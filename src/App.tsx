import './App.css'
import AddItem from './components/AddItem'
import InventoryList from './components/InventoryList'

function App() {

  return (
    <div className='flex flex-col justify-center m-4'>
      <div className="self-center text-5xl justify-center items-center">Karl's Cafe</div>
      <hr className="my-4 border-t border-gray-300"/>
      <InventoryList />
      <hr className="my-4 border-t border-gray-300"/>
      <AddItem />

    </div>
  )
}

export default App
