
import type { VercelRequest, VercelResponse } from "@vercel/node";

const ALLOWED_METHODS = ["GET", "POST", "PATCH", "DELETE"];
const TEST_API_ORIGIN = "https://qa-crud-lab-api-test.onrender.com";
const PRODUCTION_API_ORIGIN = "https://qa-crud-lab-api.onrender.com";
const TEST_FRONTEND_HOST = "qa-crud-lab-test.vercel.app";
const PRODUCTION_FRONTEND_HOST = "qa-crud-lab.vercel.app";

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

  if (
    req.headers.host?.toLowerCase() === PRODUCTION_FRONTEND_HOST &&
    appEnvironment !== "production"
  ) {
    res.status(500).json({
      error: "Production frontend requires the Production application environment.",
    });
    return;
  }

  if (
    req.headers.host?.toLowerCase() === TEST_FRONTEND_HOST &&
    appEnvironment !== "test"
  ) {
    res.status(500).json({
      error: "TEST frontend requires the TEST application environment.",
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

    if (appEnvironment === "production" && target.origin !== PRODUCTION_API_ORIGIN) {
      res.status(500).json({
        error: "Production environment must target the approved Production backend.",
      });
      return;
    }

    if (appEnvironment === "test" && target.origin !== TEST_API_ORIGIN) {
      res.status(500).json({
        error: "TEST environment must target the approved TEST backend.",
      });
      return;
    }

    const incomingUrl = new URL(
      req.url ?? "/",
      "https://vercel.internal",
    );

    const apiPath = incomingUrl.searchParams.get("path");

    if (!apiPath) {
      res.status(400).json({
        error: "Missing API path.",
      });
      return;
    }

    const segments = apiPath.split("/");

    if (
      segments.some(
        (segment) =>
          !segment ||
          segment === "." ||
          segment === "..",
      )
    ) {
      res.status(400).json({
        error: "Invalid API path.",
      });
      return;
    }

    const destination = new URL(
      `/api/${segments.map(encodeURIComponent).join("/")}`,
      target.origin,
    );

    for (const [key, value] of incomingUrl.searchParams) {
      if (key !== "path") {
        destination.searchParams.append(key, value);
      }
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
      body:
        ["GET", "HEAD"].includes(req.method ?? "")
          ? undefined
          : req.body === undefined
            ? undefined
            : JSON.stringify(req.body),
    });

    res.status(upstream.status);
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");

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
