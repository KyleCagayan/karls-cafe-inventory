import { useState } from 'react'
import reactLogo from './assets/react.svg'
import viteLogo from '/vite.svg'
import './App.css'
import AddItem from './AddItem'

function App() {
  const [count, setCount] = useState(0)

  return (
    <>
      <div className="text-9xl text-amber-700">Karl's Cafe</div>
      <AddItem />

    </>
  )
}

export default App
