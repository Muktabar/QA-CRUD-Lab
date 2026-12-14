import pool from "../config/db.js";

const EMPLOYEE_COLUMNS = `
  id,
  first_name,
  last_name,
  birthday::text AS birthday,
  email,
  department,
  address,
  created_at,
  updated_at
`;

export async function findEmployees(searchTerm: string | null) {
  const result = await pool.query(
    `
    SELECT ${EMPLOYEE_COLUMNS}
    FROM employees
    WHERE (
      $1::text IS NULL
      OR first_name ILIKE '%' || $1 || '%'
      OR last_name ILIKE '%' || $1 || '%'
      OR email ILIKE '%' || $1 || '%'
      OR id::text = LOWER($1)
    )
    ORDER BY created_at DESC, id ASC
    `,
    [searchTerm],
  );
  return result.rows;
}


export async function findEmployeeById(id: string) {
  const result = await pool.query(
    `SELECT ${EMPLOYEE_COLUMNS} FROM employees WHERE id = $1`,
    [id],
  );
  return result.rows[0] ?? null;
}

export async function createEmployee(employee: {
  first_name: string;
  last_name: string | null;
  birthday: string;
  email: string;
  department: string;
  address: string | null;
}) {
  const result = await pool.query(
    `
    INSERT INTO employees (
      first_name, last_name, birthday, email, department, address
    )
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING ${EMPLOYEE_COLUMNS}
    `,
    [
      employee.first_name,
      employee.last_name,
      employee.birthday,
      employee.email,
      employee.department,
      employee.address,
    ],
  );
  return result.rows[0];
}

export async function updateEmployee(
  id: string,
  updates: Array<{ column: string; value: unknown }>,
) {
  const values = updates.map((update) => update.value);
  const assignments = updates.map(
    (update, index) => `${update.column} = $${index + 1}`,
  );
  values.push(id);

  const result = await pool.query(
    `
    UPDATE employees
    SET ${assignments.join(", ")}
    WHERE id = $${values.length}
    RETURNING ${EMPLOYEE_COLUMNS}
    `,
    values,
  );
  return result.rows[0] ?? null;
}

export async function deleteEmployee(id: string) {
  const result = await pool.query(
    "DELETE FROM employees WHERE id = $1 RETURNING id",
    [id],
  );
  return result.rows[0] ?? null;
}
