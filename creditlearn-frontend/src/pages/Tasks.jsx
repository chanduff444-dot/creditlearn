import { useEffect, useState } from "react";
import API from "../api/axios";

export default function Tasks() {
  const [tasks, setTasks] = useState([]);

  useEffect(() => {
    fetchTasks();
  }, []);

  const fetchTasks = async () => {
    try {
      const res = await API.get("/tasks/list"); // ✅ FIXED
      setTasks(res.data.tasks);
    } catch (err) {
      console.log(err);
    }
  };

  // ✅ Accept Task
  const handleAccept = async (taskId) => {
    try {
      await API.post("/tasks/accept", { taskId }); // ✅ FIXED
      alert("Task accepted 🎉");

      fetchTasks(); // refresh
    } catch (err) {
      alert(err.response?.data?.message || "Error");
    }
  };

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Available Tasks</h1>

      {tasks.length === 0 && <p>No tasks yet</p>}

      {tasks.map((task) => (
        <div key={task._id} className="p-4 border rounded mb-3">
          <h2 className="font-bold">{task.title}</h2>
          <p>{task.description}</p>
          <p>Reward: {task.creditReward} credits</p>

          <button
            onClick={() => handleAccept(task._id)}
            className="mt-2 bg-green-500 text-white px-3 py-1 rounded"
          >
            Accept Task
          </button>
        </div>
      ))}
    </div>
  );
}