
export function renderSidebar(): string {
  return `
    <aside class="sidebar">
      <div class="sidebar-brand">
        <div class="brand-icon">◆</div>
        <div>
          <h2>QA CRUD Lab</h2>
          <p>Employee Management</p>
        </div>
      </div>

      <nav class="sidebar-nav">
        <a href="#" class="nav-link active">
          <span>▦</span>
          Employees
        </a>

        <a href="#" class="nav-link">
          <span>ⓘ</span>
          About
        </a>
      </nav>

      <div class="sidebar-footer">
        <span>Version 1.0.0</span>
      </div>
    </aside>
  `;
}
