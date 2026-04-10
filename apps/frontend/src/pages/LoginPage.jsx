import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export const LoginPage = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("master.admin@office.local");
  const [password, setPassword] = useState("ChangeMeNow123!");
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    try {
      await login(email, password);
      navigate("/");
    } catch (err) {
      setError(err.response?.data?.message ?? "Login failed");
    }
  };

  return (
    <div className="authWrap">
      <form className="panel" onSubmit={submit}>
        <h2>Office Portal Login</h2>
        <label>Email</label>
        <input value={email} onChange={(event) => setEmail(event.target.value)} />
        <label>Password</label>
        <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
        {error ? <p className="error">{error}</p> : null}
        <button type="submit">Sign In</button>
      </form>
    </div>
  );
};
