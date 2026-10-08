import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const files = {
  api: await readFile(new URL('../src/api.ts', import.meta.url), 'utf8'),
  app: await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8'),
  navbar: await readFile(new URL('../src/components/Navbar.tsx', import.meta.url), 'utf8'),
  landing: await readFile(new URL('../src/components/LandingPage.tsx', import.meta.url), 'utf8'),
  index: await readFile(new URL('../index.html', import.meta.url), 'utf8'),
  scan: await readFile(new URL('../src/pages/ScanPage.tsx', import.meta.url), 'utf8'),
  codebookPage: await readFile(new URL('../src/pages/CodebookPage.tsx', import.meta.url), 'utf8'),
  codebook: await readFile(
    new URL('../src/utils/imagePipeline.ts', import.meta.url),
    'utf8'
  ),
  imageValidation: await readFile(
    new URL('../src/utils/projectImageValidation.ts', import.meta.url),
    'utf8'
  ),
  evaluation: await readFile(
    new URL('../src/pages/EvaluationPage.tsx', import.meta.url),
    'utf8'
  ),
};

assert.match(files.api, /formData\.append\('mode', mode\)/);
assert.match(files.api, /controller\.signal\.aborted/);
assert.match(files.api, /Backend request timed out after \$\{API_CONFIG\.TIMEOUT_MS\} ms/);
assert.match(files.api, /throw new Error\(/);
assert.doesNotMatch(files.api, /falling back to mock mode/);
assert.match(files.api, /fetch\(`\$\{API_CONFIG\.BASE_URL\}\/api\/evaluation`/);
assert.match(files.app, /Image could not be processed/);
assert.match(files.app, /handleRunPipeline\(undefined, undefined, undefined, mode\)/);
assert.match(files.app, /handleRunPipeline\(currentImage, undefined, undefined, 'manual'\)/);
assert.match(files.scan, /onRunPipeline\('auto'\)/);
assert.match(files.evaluation, /fetchEvaluationResults\(\)/);
assert.match(files.navbar, /src="\/logo\.png"/);
assert.match(files.index, /href="\/logo\.png"/);
assert.match(files.index, /rel="preload" as="image" href="\/logo\.png"/);
assert.match(files.app, /<LandingPage appReady=\{workspaceReady\} onComplete=\{finishLanding\} \/>/);
assert.match(files.app, /requestAnimationFrame\(\(\) => setWorkspaceReady\(true\)\)/);
assert.match(files.landing, /MINIMUM_INTRO_MS = 3600/);
assert.match(files.landing, /role="progressbar"/);
assert.match(files.landing, /map\(\(\{ icon: Icon, label, number \}\)/);
assert.match(files.codebookPage, /VLP · 9EX12 · E · 12 · E · 3/);
assert.match(files.codebookPage, /does not read letters or numbers/);
assert.match(files.imageValidation, /MINIMUM_SATURATION = 120/);
assert.match(files.imageValidation, /MAXIMUM_CENTER_OFFSET = 0\.12/);
assert.match(files.imageValidation, /Image not recognized/);
assert.match(files.app, /await validateProjectImage\(file\)/);
assert.match(files.app, /await validateProjectImage\(imageDataUrl\)/);
assert.doesNotMatch(files.scan, />\s*shape_metrics\s*</);
assert.doesNotMatch(files.scan, />\s*cv2\.moments\s*</);
assert.doesNotMatch(files.navbar, /Target:|http:\/\/localhost:5000|Test Ping/);
const logo = await readFile(new URL('../public/logo.png', import.meta.url));
assert.equal(logo.subarray(1, 4).toString(), 'PNG');
assert.equal(logo[25], 6, 'Logo PNG must retain its transparent alpha channel');
for (const location of [
  'Hub Alpha · Bandra Kurla Complex',
  'Checkpoint North · Andheri East',
  'Dispatch Node · Lower Parel',
  'Service Stop · Powai',
  'Godrej One · Vikhroli East',
  'Peninsula Corporate Park · Lower Parel',
  'One BKC · Bandra Kurla Complex',
  'Express Towers · Nariman Point',
]) {
  assert.ok(files.codebook.includes(location), `Missing route codebook entry: ${location}`);
}

const baseUrl = process.env.DABBADECODE_API_URL || 'http://localhost:5000';
const healthResponse = await fetch(`${baseUrl}/api/health`);
assert.equal(healthResponse.status, 200);
assert.deepEqual(await healthResponse.json(), { status: 'ok' });

const evaluationResponse = await fetch(`${baseUrl}/api/evaluation`);
assert.equal(evaluationResponse.status, 200);
const evaluation = await evaluationResponse.json();
assert.equal(typeof evaluation.total_images, 'number');
assert.equal(typeof evaluation.accuracy?.end_to_end, 'number');
assert.ok(evaluation.shape_confusion_matrix?.matrix);
assert.ok(evaluation.color_confusion_matrix?.matrix);

const samplePath = new URL('../backend/dataset/images/blue_circle_bright_01.jpg', import.meta.url);
const imageBytes = await readFile(samplePath);
for (const mode of ['auto', 'manual']) {
  const formData = new FormData();
  formData.append('image', new Blob([imageBytes], { type: 'image/jpeg' }), 'sample.jpg');
  formData.append('mode', mode);
  if (mode === 'manual') {
    for (const [key, value] of Object.entries({
      h_min: 95,
      h_max: 130,
      s_min: 70,
      s_max: 255,
      v_min: 25,
      v_max: 255,
      kernel: 5,
      canny_low: 50,
      canny_high: 150,
    })) {
      formData.append(key, String(value));
    }
  }
  const processResponse = await fetch(`${baseUrl}/api/process`, {
    method: 'POST',
    body: formData,
  });
  assert.equal(processResponse.status, 200, `${mode} processing failed`);
  const processResult = await processResponse.json();
  assert.deepEqual(
    Object.keys(processResult).sort(),
    ['color', 'confidence', 'instruction', 'shape', 'shape_metrics', 'stages'].sort()
  );
  assert.equal('error' in processResult, false);
  assert.equal(processResult.color, 'Blue');
  assert.equal(processResult.shape, 'Circle');
  assert.equal(
    processResult.instruction,
    'Checkpoint North · Andheri East → Godrej One · Vikhroli East'
  );
  assert.ok(processResult.confidence >= 0 && processResult.confidence <= 1);
  assert.deepEqual(
    Object.keys(processResult.stages).sort(),
    ['original', 'hsv', 'mask', 'cleaned', 'edges', 'contour'].sort()
  );
}

console.log('SUCCESS: frontend mode/error wiring and live health/evaluation/auto/manual process endpoints verified.');
