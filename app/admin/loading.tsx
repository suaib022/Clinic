// Shown while an admin page loads on the server.
export default function AdminLoading() {
  return (
    <main className="main pt-5 admin-main" aria-busy="true">
      <div className="d-flex align-items-stretch" style={{ minHeight: 'calc(100vh - 100px)' }}>
        <div className="flex-grow-1 admin-content">
          <div className="admin-skel admin-skel-title" />
          <div className="admin-stat-grid">{[0, 1, 2, 3].map((i) => <div key={i} className="admin-skel admin-skel-card" />)}</div>
          <div className="admin-skel admin-skel-table" />
        </div>
      </div>
    </main>
  );
}
