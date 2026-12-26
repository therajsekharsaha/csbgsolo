import './fa-config.js';
import '@fortawesome/fontawesome-free/js/all.js';
import React from 'react';
import {createRoot} from 'react-dom/client';
import Game from './Game.jsx';
import './index.css';
createRoot(document.getElementById('root')).render(<Game/>);
