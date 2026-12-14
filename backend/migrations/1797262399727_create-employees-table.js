export const up = (pgm) => {
  pgm.createTable("employees", {
    id: {
      type: "uuid",
      primaryKey: true,
      notNull: true,
      default: pgm.func("gen_random_uuid()"),
    },
    first_name: {
      type: "varchar(100)",
      notNull: true,
    },
    last_name: {
      type: "varchar(100)",
    },
    birthday: {
      type: "date",
      notNull: true,
    },
    email: {
      type: "varchar(255)",
      notNull: true,
    },
    department: {
      type: "varchar(100)",
      notNull: true,
    },
    address: {
      type: "varchar(255)",
    },
    created_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("CURRENT_TIMESTAMP"),
    },
    updated_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("CURRENT_TIMESTAMP"),
    },
  });

  // Email must be unique, regardless of letter casing.
  pgm.createIndex("employees", "lower(email)", {
    name: "employees_email_unique_idx",
    unique: true,
  });

  // Only the six approved departments are allowed.
  pgm.addConstraint("employees", "employees_department_check", {
    check: `department IN (
      'Engineering',
      'IT',
      'Quality Assurance',
      'Human Resources',
      'Finance',
      'Marketing'
    )`,
  });

  // Automatically update updated_at whenever an employee changes.
  pgm.sql(`
    CREATE FUNCTION update_employee_timestamp()
    RETURNS TRIGGER AS $$
    BEGIN
      NEW.updated_at = CURRENT_TIMESTAMP;
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;

    CREATE TRIGGER employees_updated_at_trigger
    BEFORE UPDATE ON employees
    FOR EACH ROW
    EXECUTE FUNCTION update_employee_timestamp();
  `);
};

export const down = (pgm) => {
  pgm.sql(`
    DROP TRIGGER IF EXISTS employees_updated_at_trigger ON employees;
    DROP FUNCTION IF EXISTS update_employee_timestamp();
  `);

  pgm.dropTable("employees");
};