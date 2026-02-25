import './App.css'
import AddItem from './AddItem'
import InventoryList from './components/InventoryList'

function App() {

  return (
    <div className='flex flex-col justify-center'>
      <div className="text-5xl">Karl's Cafe</div>
      <hr className="my-4 border-t border-gray-300"/>
      <InventoryList />
      <hr className="my-4 border-t border-gray-300"/>
      <AddItem />

    </div>
  )
}

export default App
