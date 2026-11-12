import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import ReturnTab from "./components/ReturnTab";
const returnTab = location.hash === "#return-tab";
if (returnTab) document.documentElement.classList.add("return-tab-root");
import "./styles.css";
import "./glass.css";
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>{returnTab ? <ReturnTab /> : <App />}</React.StrictMode>,
);
import "./canvas.css";
import "./material.css";

import "./resize.css";
import "./refinements-102.css";

import "./backgrounds.css";
import "./docking.css";
import "./update-notice.css";

import "./components/weather.css";
import "./components/button-editor.css";
import "./fixes-120.css";
import "./fixes-120-3.css";

import "./fixes-120-4.css";

import "./header-121.css";
