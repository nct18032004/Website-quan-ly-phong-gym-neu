import { Navigate } from "react-router-dom";

/** Trang đầy đủ CRUD nằm tại /admin/users (AdminLayout). */
export function UsersPage() {
  return <Navigate to="/admin/users" replace />;
}
