import { useState } from "react";
import { useNavigate } from "react-router-dom";
import API from "../api/axios";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const navigate = useNavigate();

  const handleLogin = async () => {
    try {
      const res = await API.post("/auth/login", { email, password });

      // ✅ Save token
      localStorage.setItem("token", res.data.token);

      const user = res.data.user;

      // ✅ Save user
      localStorage.setItem("user", JSON.stringify(user));

      alert("Login successful 🎉");

      // ✅ Role-based redirect
      if (user.role === "student") {
        navigate("/student");
      } else if (user.role === "jobgiver") {
        navigate("/jobgiver");
      } else {
        navigate("/");
      }

    } catch (err) {
      alert(err.response?.data?.message || "Login failed");
    }
  };

  return (
    <div className="flex h-screen items-center justify-center bg-ink-100">
      <div className="bg-white p-6 rounded-2xl shadow-card w-80">
        <h2 className="text-xl font-bold mb-4">Login</h2>

        <input
          className="w-full mb-3 p-2 border rounded"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <input
          type="password"
          className="w-full mb-3 p-2 border rounded"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <button
          onClick={handleLogin}
          className="w-full bg-brand-500 text-white p-2 rounded-xl"
        >
          Login
        </button>
      </div>
    </div>
  );
}