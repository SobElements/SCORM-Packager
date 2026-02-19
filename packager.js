// SCORM Packager JavaScript - NO CODE INJECTION VERSION

function escapeXML(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getManifestXML(activityName) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<manifest identifier="canva_scorm_1_2" version="1.0"
  xmlns="http://www.imsproject.org/xsd/imscp_rootv1p1p2"
  xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_rootv1p2"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="
    http://www.imsproject.org/xsd/imscp_rootv1p1p2 imscp_rootv1p1p2.xsd
    http://www.adlnet.org/xsd/adlcp_rootv1p2 adlcp_rootv1p2.xsd">
 
  <organizations default="ORG1">
    <organization identifier="ORG1">
      <title>${escapeXML(activityName)}</title>
      <item identifier="ITEM1" identifierref="RES1" isvisible="true">
        <title>Activity</title>
      </item>
    </organization>
  </organizations>
 
  <resources>
    <resource identifier="RES1" type="webcontent" adlcp:scormtype="sco" href="scorm.html">
      <file href="scorm.html"/>
      <file href="scorm.js"/>
      <file href="index.html"/>
    </resource>
  </resources>
</manifest>`;
}

function getSCORMHTML() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>SCORM Activity</title>
  <style>
    html, body { height: 100%; margin: 0; overflow: hidden; }
    iframe { width: 100%; height: 100%; border: 0; display: block; }
  </style>
</head>
<body>
  <iframe id="content" src="index.html" title="Activity"></iframe>

  <script type="module">
    import { initSCORM, setScore, setComplete, finishSCORM } from "./scorm.js";

    initSCORM();

    window.addEventListener("message", (event) => {
      const data = event.data;
      if (!data || typeof data !== "object") return;

      if (data.type === "scormScore") {
        setScore(data.score);
        console.log("SCORM: Score received -", data.score);
      }
      if (data.type === "scormComplete") {
        setComplete(true);
        finishSCORM();
        console.log("SCORM: Activity completed");
      }
    });

    window.addEventListener("beforeunload", () => {
      finishSCORM();
    });
  </` + `script>
</body>
</html>`;
}

function getSCORMJS() {
  return `// scorm.js (SCORM 1.2 helper)
let api = null;
let initialized = false;

function findAPI(win) {
  let tries = 0;
  while (win && tries < 500) {
    if (win.API) return win.API;
    if (win.parent && win.parent !== win) win = win.parent;
    else if (win.opener) win = win.opener;
    else return null;
    tries++;
  }
  return null;
}

function getAPI() {
  if (api) return api;
  api = findAPI(window);
  return api;
}

export function initSCORM() {
  const API = getAPI();
  if (!API) {
    console.warn("SCORM API not found. This will not track in Moodle.");
    return false;
  }
  const ok = API.LMSInitialize("");
  initialized = ok === "true";
  return initialized;
}

export function setScore(percent0to100) {
  const API = getAPI();
  if (!API || !initialized) return;

  const score = Math.max(0, Math.min(100, Number(percent0to100)));

  API.LMSSetValue("cmi.core.score.raw", String(score));
  API.LMSSetValue("cmi.core.score.min", "0");
  API.LMSSetValue("cmi.core.score.max", "100");
  API.LMSCommit("");
}

export function setComplete(passed = true) {
  const API = getAPI();
  if (!API || !initialized) return;

  API.LMSSetValue("cmi.core.lesson_status", passed ? "passed" : "completed");
  API.LMSCommit("");
}

export function finishSCORM() {
  const API = getAPI();
  if (!API || !initialized) return;
  API.LMSCommit("");
  API.LMSFinish("");
  initialized = false;
}`;
}

async function generateSCORM() {
  const activityName = document.getElementById('activityName').value.trim();
  const htmlCode = document.getElementById('htmlCode').value.trim();

  if (!activityName) {
    showStatus('error', 'Please enter an activity name.');
    return;
  }

  if (!htmlCode) {
    showStatus('error', 'Please paste your HTML code.');
    return;
  }

  try {
    const zip = new JSZip();

    zip.file('index.html', htmlCode);
    zip.file('imsmanifest.xml', getManifestXML(activityName));
    zip.file('scorm.html', getSCORMHTML());
    zip.file('scorm.js', getSCORMJS());

    const content = await zip.generateAsync({ type: 'blob' });

    const url = URL.createObjectURL(content);
    const a = document.createElement('a');
    a.href = url;
    a.download = activityName.replace(/[^a-z0-9]/gi, '_').toLowerCase() + '_scorm.zip';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showStatus('success', '✅ SCORM package created! Upload to Moodle.');

  } catch (error) {
    showStatus('error', 'Error: ' + error.message);
    console.error(error);
  }
}

function showStatus(type, message) {
  const statusDiv = document.getElementById('status');
  statusDiv.className = 'status ' + type;
  statusDiv.textContent = message;
  statusDiv.style.display = 'block';

  if (type === 'success') {
    setTimeout(function() {
      statusDiv.style.display = 'none';
    }, 10000);
  }
}

function clearForm() {
  document.getElementById('activityName').value = 'AI Activity';
  document.getElementById('htmlCode').value = '';
  document.getElementById('status').style.display = 'none';
}

document.getElementById('generateBtn').addEventListener('click', generateSCORM);
document.getElementById('clearBtn').addEventListener('click', clearForm);

document.getElementById('htmlCode').addEventListener('keydown', function(e) {
  if (e.ctrlKey && e.key === 'Enter') {
    generateSCORM();
  }
});