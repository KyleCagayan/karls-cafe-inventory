import { useEffect, useState } from 'react';
import './App.css';
import AddItem from './components/AddItem';
import InventoryList from './components/InventoryList';
import { collection, getDocs } from 'firebase/firestore';
import { db } from './firestore';

function App() {
  const [categories, setCategories] = useState<string[]>([]);

  useEffect(() => {
    const fetchCategories = async () => {
      const snapshot = await getDocs(collection(db, 'categories'));
      const data = snapshot.docs.map((doc) => doc.data().name);
      setCategories(data);
    };
    fetchCategories();
  }, []);

  return (
    <div className="flex flex-col justify-center p-4 bg-[#F9FAFB] min-h-screen w-full">
      <div className="self-center text-5xl">Karl's Cafe</div>
      <hr className="my-4 border-t border-gray-300" />
      <InventoryList categories={categories} />
      <hr className="my-4 border-t border-gray-300" />
      <AddItem categories={categories} setCategories={setCategories} />
    </div>
  );
}

export default App;