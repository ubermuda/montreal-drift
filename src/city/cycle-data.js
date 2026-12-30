// Vite's dev server transforms JSON into JavaScript. Put the lazy boundary on
// this module so browsers never require a JSON MIME type for transformed code.
import data from './cycle-network.json' with { type: 'json' };

export default data;
