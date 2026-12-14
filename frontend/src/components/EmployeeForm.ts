export function renderEmployeeForm(): string {
  return `
    <div class="modal-overlay" id="employee-modal" aria-hidden="true">
      <div class="employee-modal" role="dialog" aria-modal="true" aria-labelledby="employee-modal-title">
        <div class="modal-header">
          <div>
            <h2 id="employee-modal-title">Add Employee</h2>
            <p id="employee-modal-description">Enter the employee's information below.</p>
          </div>
          <button type="button" class="modal-close" id="close-modal-btn" aria-label="Close">&times;</button>
        </div>

        <form id="employee-form">
          <div class="form-grid">
            <div class="form-group">
              <label for="firstName">First Name *</label>
              <input id="firstName" name="firstName" type="text" maxlength="100" required />
            </div>
            <div class="form-group">
              <label for="lastName">Last Name</label>
              <input id="lastName" name="lastName" type="text" maxlength="100" />
            </div>
            <div class="form-group">
              <label for="birthday">Birthday *</label>
              <input id="birthday" name="birthday" type="text" placeholder="DD.MM.YYYY" required />
            </div>
            <div class="form-group">
              <label for="email">Email *</label>
              <input id="email" name="email" type="email" maxlength="255" required />
            </div>
            <div class="form-group">
              <label for="department">Department *</label>
              <select id="department" name="department" required>
                <option value="">Select department</option>
                <option value="Engineering">Engineering</option>
                <option value="IT">IT</option>
                <option value="Quality Assurance">Quality Assurance</option>
                <option value="Human Resources">Human Resources</option>
                <option value="Finance">Finance</option>
                <option value="Marketing">Marketing</option>
              </select>
            </div>
            <div class="form-group">
              <label for="address">Address</label>
              <input id="address" name="address" type="text" maxlength="255" />
            </div>
          </div>
          <p class="form-note">* Mandatory fields</p>
          <div class="modal-actions">
            <button type="button" class="secondary-btn" id="cancel-modal-btn">Cancel</button>
            <button type="submit" class="primary-btn" id="save-employee-btn">Save Employee</button>
          </div>
        </form>
      </div>
    </div>
  `;
}
