// import { useEffect, useState } from "react";
// import "./App.css";
// import AddItem from "./components/AddItem";
// import InventoryList from "./components/InventoryList";
// import { collection, getDocs } from "firebase/firestore";
// import { db, auth } from "./firestore";
// import {
//   onAuthStateChanged,
//   signOut,
//   signInWithEmailAndPassword,
// } from "firebase/auth";
// import type { User } from "firebase/auth";

// function App() {
//   const [user, setUser] = useState<User | null>(null);
//   const [loading, setLoading] = useState(true);

//   const [email, setEmail] = useState("");
//   const [password, setPassword] = useState("");
//   const [error, setError] = useState("");

//   const [categories, setCategories] = useState<string[]>([]);

//   // 🔐 Auth listener
//   useEffect(() => {
//     const unsubscribe = onAuthStateChanged(auth, (user) => {
//       setUser(user);
//       setLoading(false);
//     });

//     return unsubscribe;
//   }, []);

//   // 📦 Fetch categories ONLY when logged in
//   useEffect(() => {
//     if (!user) return;

//     const fetchCategories = async () => {
//       const snapshot = await getDocs(collection(db, "categories"));
//       const data = snapshot.docs.map((doc) => doc.data().name);
//       setCategories(data);
//     };

//     fetchCategories();
//   }, [user]);

//   const handleLogin = async (e: React.FormEvent) => {
//     e.preventDefault();
//     setError("");

//     try {
//       await signInWithEmailAndPassword(auth, email, password);
//     } catch (err: any) {
//       setError(err.message);
//     }
//   };

//   const handleLogout = async () => {
//     await signOut(auth);
//   };

//   if (loading) return <div>Loading...</div>;

//   // 🔒 Not logged in → show login form
//   if (!user) {
//     return (
//       <div className="flex flex-col items-center justify-center h-screen bg-[#F9FAFB]">
//         <h1 className="text-4xl mb-6">Karl's Cafe Login</h1>

//         <form onSubmit={handleLogin} className="flex flex-col gap-4 w-80">
//           <input
//             type="email"
//             placeholder="Email"
//             value={email}
//             onChange={(e) => setEmail(e.target.value)}
//             className="border p-2 rounded"
//             required
//           />

//           <input
//             type="password"
//             placeholder="Password"
//             value={password}
//             onChange={(e) => setPassword(e.target.value)}
//             className="border p-2 rounded"
//             required
//           />

//           <button
//             type="submit"
//             className="bg-black text-white py-2 rounded"
//           >
//             Login
//           </button>

//           {error && <p className="text-red-500">{error}</p>}
//         </form>
//       </div>
//     );
//   }

//   // ✅ Logged in → show app
//   return (
//     <div className="flex flex-col justify-center p-4 bg-[#F9FAFB] w-full">
//       <div className="flex justify-between items-center py-5">
//         <div className="text-5xl text-left sm:text-center">
//           Karl's Cafe
//         </div>
//         <div>
//           <button
//             onClick={handleLogout}
//             className="text-sm bg-gray-200 px-3 py-1 rounded"
//           >
//             Logout
//           </button>
//           <button
//             onClick={handleLogout}
//             className="text-sm bg-gray-200 px-3 py-1 rounded"
//           >
//             Logout
//           </button>
//         </div>
//       </div>

//       <InventoryList categories={categories} />
//       <hr className="my-4 border-t border-gray-300" />
//       <AddItem categories={categories} setCategories={setCategories} />
//     </div>
//   );
// }

// export default App;

import AuthGate from "./components/AuthGate";

function App() {
  return <AuthGate />;
}

export default App;