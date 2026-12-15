
import type { VercelRequest, VercelResponse } from "@vercel/node";

const ALLOWED_METHODS = ["GET", "POST", "PATCH", "DELETE"];

const PRODUCTION_API_HOST = "qa-crud-lab-api.onrender.com";

export default async function handler(
  req: VercelRequest,
  res: VercelResponse,
): Promise<void> {
  const apiTarget = process.env.API_TARGET;
  const appEnvironment = process.env.APP_ENV;

  if (!apiTarget || !appEnvironment) {
    res.status(500).json({
      error: "API_TARGET or APP_ENV is not configured.",
    });
    return;
  }

  if (!["production", "test"].includes(appEnvironment)) {
    res.status(500).json({
      error: "Invalid APP_ENV configuration.",
    });
    return;
  }

  if (!ALLOWED_METHODS.includes(req.method ?? "")) {
    res.setHeader("Allow", ALLOWED_METHODS.join(", "));
    res.status(405).json({
      error: "Method not allowed.",
    });
    return;
  }

  try {
    const target = new URL(apiTarget);

    if (
      target.protocol !== "https:" ||
      target.pathname !== "/" ||
      target.search ||
      target.hash ||
      target.username ||
      target.password
    ) {
      res.status(500).json({
        error: "Invalid API_TARGET configuration.",
      });
      return;
    }

    if (
      appEnvironment === "test" &&
      target.hostname === PRODUCTION_API_HOST
    ) {
      res.status(500).json({
        error: "TEST environment cannot target the Production backend.",
      });
      return;
    }

const incomingUrl = new URL(
  req.url ?? "/",
  "https://vercel.internal",
);

const apiPath = incomingUrl.pathname.replace(/^\/api\/?/, "");

const destination = new URL(
  `/api/${apiPath}`,
  target.origin,
);

console.log("PROXY DEBUG", {
  method: req.method,
  url: req.url,
  pathname: incomingUrl.pathname,
  apiPath,
  destination: destination.href,
});

    const queryIndex = req.url?.indexOf("?") ?? -1;

    if (queryIndex !== -1) {
      destination.search = req.url!.slice(queryIndex);
    }

    const headers = new Headers();

    for (const key of ["content-type", "accept"]) {
      const value = req.headers[key];

      if (value) {
        headers.set(
          key,
          Array.isArray(value) ? value.join(", ") : value,
        );
      }
    }

    const upstream = await fetch(destination, {
      method: req.method,
      headers,
      body: ["GET", "HEAD"].includes(req.method ?? "")
        ? undefined
        : JSON.stringify(req.body),
    });

    res.status(upstream.status);

    const contentType = upstream.headers.get("content-type");

    if (contentType) {
      res.setHeader("Content-Type", contentType);
    }

    res.send(Buffer.from(await upstream.arrayBuffer()));
  } catch (error) {
    console.error("API proxy failed:", error);

    res.status(502).json({
      error: "Backend service unavailable.",
    });
  }
}
