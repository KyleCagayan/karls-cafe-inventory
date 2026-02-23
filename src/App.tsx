import './App.css'
import AddItem from './AddItem'
import InventoryList from './components/InventoryList'

function App() {

  return (
    <div className='flex flex-col justify-center'>
      <div className="text-5xl">Karl's Cafe</div>
      <InventoryList />
      <AddItem />

    </div>
  )
}

export default App
