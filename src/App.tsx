import { TerminalView } from "./components/Terminal";
import { AiPanel } from "./components/AiPanel";
import "./App.css";

function App() {
  return (
    <div className="app text-xl">
      <TerminalView />
      <AiPanel />
    </div>
  );
}

export default App;
