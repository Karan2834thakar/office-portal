import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export const PermissionGate = ({ permission, children }) => {
  const { can } = useAuth();
  if (!can(permission)) {
    return <Navigate to="/" replace />;
  }
  return children;
};
