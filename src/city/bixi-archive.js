// Separate chunk for the compendium and live mode. Static JSON imports
// work in both Vite's dev server and Node's test runner.
import regular from './bixi-regular.json' with { type: 'json' };
export default regular;
