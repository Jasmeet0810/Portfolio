export type Step = { name: string; does: string };
export type Work = {
  id: string; name: string; where: string; line: string; problem: string;
  steps: Step[]; decisions: string[]; tools: string[];
  links?: { label: string; href: string }[];
};
const gh = 'https://github.com/Jasmeet0810/';

export const WORK: Work[] = [
  {
    id: 'tenancy', name: 'Tenancy Checker', where: 'Open source, for Dubai renters',
    line: 'Reads your rent contract before you sign it.',
    problem: 'Most people sign a Dubai rent contract without knowing which clauses the law doesn’t allow. This reads it first, flags the risky lines and works out the dates to remember.',
    steps: [
      { name: 'Hide', does: 'Emirates IDs, phone numbers, emails and IBANs are masked before anything reads the text.' },
      { name: 'Read', does: 'An AI model, or a free pattern reader, pulls out the facts with a quote for each one.' },
      { name: 'Prove', does: 'Every quote is looked up in the contract. No match, no fact.' },
      { name: 'Judge', does: 'Plain code compares each clause with Dubai rental law and names the article.' },
      { name: 'Report', does: 'Risky lines are marked in the contract, next to the reason and the last day to act.' },
    ],
    decisions: ['The AI never gives the legal verdict. Code does, so the same facts always get the same answer.', 'Text hidden in a contract can’t change the rules.'],
    tools: ['Python', 'FastAPI', 'Pydantic', 'LLM structured outputs', 'pytest'],
    links: [{ label: 'Code on GitHub', href: gh + 'tenancy-checker' }],
  },
  {
    id: 'property', name: 'Property intelligence', where: 'Unique Asset Experts',
    line: 'Ask your property records anything. Get a straight answer.',
    problem: 'Property, owner and tenant details were buried in records that people searched by hand. I built a retrieval system, so now they just ask.',
    steps: [
      { name: 'Records', does: 'Property, owner and tenant information, along with contracts and agreements, is the source of truth.' },
      { name: 'Embed', does: 'Each piece of text becomes a vector, so it can be found by meaning and not only by exact words.' },
      { name: 'Search', does: 'The question becomes a vector too. Vector search returns the records closest to it.' },
      { name: 'Gemini', does: 'LangChain passes the matching records to Gemini with the question, so the answer comes from company data.' },
      { name: 'Answer', does: 'The person gets a direct reply in plain English.' },
    ],
    decisions: ['Retrieval keeps answers tied to real records.', 'The same approach also summarises and queries contracts.'],
    tools: ['Gemini', 'LangChain', 'Vector search', 'Python'],
    links: [{ label: 'Try retrieval on your own text', href: '/lab#bench' }],
  },
  {
    id: 'crm', name: 'Brokerage CRM', where: 'Future Legacy Real Estate',
    line: 'The web app a Dubai brokerage will run its sales on.',
    problem: 'Off-the-shelf CRMs make teams work their way. This brokerage is building its own, shaped around how its people sell. I build the web app, for desktop and phone.',
    steps: [
      { name: 'Contract', does: 'Every request and response is defined once as a typed schema, shared by frontend and backend.' },
      { name: 'Mock API', does: 'A mock server follows the same contract, so screens get built before the real endpoint exists.' },
      { name: 'Web app', does: 'React and TypeScript. Saved data shows at once while fresh data loads.' },
      { name: 'Roles', does: 'Nine roles, from agent to owner, each see the screens and actions meant for them.' },
      { name: 'Tests', does: 'Automated tests check the main flows, accessibility and phone layouts.' },
    ],
    decisions: ['Business rules live on the server, so every screen follows the same ones.', 'It installs from the browser, so there is no app store step.'],
    tools: ['React', 'TypeScript', 'TanStack Query', 'zod', 'Playwright'],
  },
  {
    id: 'invoice', name: 'Invoice checker', where: 'Freelance client',
    line: 'Reads an invoice, then redoes the maths.',
    problem: 'AI can misread a number, and a misread invoice means a wrong payment. This reads Indian GST invoices, works out every sum again and approves only what adds up.',
    steps: [
      { name: 'Sort', does: 'Blank and broken files are turned away. A file with several invoices is split into one each.' },
      { name: 'Read', does: 'Known layouts are read by plain code. Scans go through OCR, and other layouts go to a vision model.' },
      { name: 'Recheck', does: 'Every line, tax row and total is worked out again, separately from the AI.' },
      { name: 'Decide', does: 'If the maths, the cross-check and the currency agree, it’s approved. If not, it waits for a person, with the reason.' },
      { name: 'Correct', does: 'A reviewer fixes a value and the whole check runs again. Every change is recorded.' },
    ],
    decisions: ['The AI reads, but it never approves. Plain arithmetic does.', 'Even a person can’t approve an invoice that doesn’t add up.'],
    tools: ['Python', 'FastAPI', 'Qwen-VL', 'Mistral OCR', 'PostgreSQL', 'Pydantic', 'pytest'],
  },
  {
    id: 'proposal', name: 'Proposal generator', where: 'Lazulite',
    line: 'Product page in, branded slides out, human in charge.',
    problem: 'Every proposal started with copy and paste. Now the AI does the drafting, and a person approves every word before the file is made.',
    steps: [
      { name: 'Extract', does: 'Reads the product page and pulls out the content.' },
      { name: 'Condense', does: 'The model cuts it to a fixed shape: a two-line overview, then two points each for specifications, integration and infrastructure.' },
      { name: 'Review', does: 'The person reads the draft and asks for changes in a chat.' },
      { name: 'Approve', does: 'Nothing goes further until someone approves it.' },
      { name: 'Slides', does: 'A background job builds the branded PowerPoint and reports progress.' },
    ],
    decisions: ['A fixed output shape makes every deck consistent.', 'Approval comes before generation, so mistakes are cheap to fix.'],
    tools: ['Claude API', 'Flask', 'React', 'LangChain', 'PostgreSQL', 'Redis'],
  },
  {
    id: 'pricing', name: 'Pricing estimator', where: 'Personal project',
    line: 'Throw any quotation at it. Get a cost estimate back.',
    problem: 'Quotations show up as PDFs, Word files, spreadsheets and blurry photos. This service reads the lot and turns the line items into an estimate.',
    steps: [
      { name: 'Upload', does: 'Accepts PDF, Word, Excel, images and plain text.' },
      { name: 'OCR', does: 'Scanned pages and photos are turned into text.' },
      { name: 'Line items', does: 'Each line is separated and classified. A fast keyword mode is the default, with a local Llama 3 model as the other option.' },
      { name: 'Quantities', does: 'Amounts and measurements are pulled out of each line.' },
      { name: 'Estimate', does: 'Costs come from an editable cost table. The reply has an estimated cost, a suggested price and a confidence range.' },
    ],
    decisions: ['The model runs locally, so quotations stay on the machine.', 'Results export to CSV and Excel.'],
    tools: ['FastAPI', 'Tesseract OCR', 'Llama 3', 'Ollama'],
  },
  {
    id: 'eeg', name: 'EEG depression study', where: 'Accepted at IEEE ICCCNT 2025',
    line: 'Which part of the head shows depression? And why did 98% turn out to be wrong?',
    problem: 'My paper’s models scored 98%. But the same people were in training and testing. I tested again on new people, from two labs, and looked for what really differs.',
    steps: [
      { name: 'Signals', does: 'Resting-state EEG from 64 channels, from people with and without a depression diagnosis.' },
      { name: 'Clean', does: 'Filtering removes mains hum and out-of-range frequencies. ICA removes artefacts such as blinks.' },
      { name: 'Features', does: 'Temporal, statistical, spectral and entropy features from five brain regions.' },
      { name: 'Train', does: 'LSTM, CNN-LSTM and Transformer models, checked with five-fold cross-validation.' },
      { name: 'Test again', does: 'The same designs face people they have never met. The score falls to 43 to 55%, about the same as guessing.' },
      { name: 'Map it', does: 'Raw recordings from two labs show more beta waves around the centre of the head in people with depression.' },
    ],
    decisions: ['Nobody is ever in both training and testing.', 'The main check was written down before looking at the new recordings.', 'The brain area had to show up again in a second lab.'],
    tools: ['Python', 'PyTorch', 'TensorFlow'],
    links: [{ label: 'See the results', href: '/research' }, { label: 'Code on GitHub', href: gh + 'Depression-Detection-Using-Time-Series-Model' }],
  },
  {
    id: 'scoring', name: 'Lead scoring', where: 'Unique Asset Experts',
    line: 'Tells a sales team who to call first.',
    problem: 'Leads pile up faster than anyone can call them. These services score every one, so the team starts with the best shot.',
    steps: [
      { name: 'Lead', does: 'A lead arrives in the CRM.' },
      { name: 'API', does: 'The CRM sends it to a FastAPI service over REST.' },
      { name: 'Score', does: 'The service works out a priority score.' },
      { name: 'Store', does: 'Scores are kept in PostgreSQL.' },
      { name: 'CRM', does: 'The score goes back to the CRM, where the sales team works.' },
    ],
    decisions: ['Scoring is its own service, so it can change without touching the CRM.'],
    tools: ['Python', 'FastAPI', 'PostgreSQL'],
  },
  {
    id: 'digits', name: 'Digit recogniser', where: 'Personal project',
    line: 'A neural network that fits inside this page.',
    problem: 'Neural networks are usually a black box. This one opens up: draw a digit and watch it work the answer out.',
    steps: [
      { name: 'Drawing', does: 'Your drawing is centred and shrunk to 28 by 28 pixels, the way the training images were.' },
      { name: '128', does: 'The first hidden layer: 128 neurons, each looking at all 784 pixels.' },
      { name: '64', does: 'The second hidden layer combines those into 64 signals.' },
      { name: 'Output', does: 'Ten outputs, one per digit. The strongest one is the answer.' },
    ],
    decisions: ['Weights are stored as 8-bit numbers, so the whole model is 110 KB.', 'Trained on tilted and shifted digits, because people don’t draw neatly.'],
    tools: ['PyTorch', 'TypeScript'],
    links: [{ label: 'Draw a digit', href: '/lab' }, { label: 'Original notebook', href: gh + 'Handwritten-Digital-Recognition' }],
  },
  {
    id: 'campaign', name: 'Campaign dashboard', where: 'Demo for a marketing agency',
    line: 'Four ad platforms, one honest view.',
    problem: 'Four platforms usually means four tabs and four versions of the truth. This demo puts them side by side, using sample data.',
    steps: [
      { name: 'Data', does: 'Sample campaign data from Instagram, Facebook, YouTube and Google.' },
      { name: 'Metrics', does: 'Pandas works out click-through rate, cost per click and conversion rate.' },
      { name: 'Charts', does: 'Altair charts show impressions and clicks over time.' },
      { name: 'Assistant', does: 'Type a question in plain English. The answer is worked out from the data.' },
    ],
    decisions: ['Raw data stays one click away, so any number can be checked.'],
    tools: ['Streamlit', 'Pandas', 'Altair'],
    links: [{ label: 'Open the live demo', href: 'https://trifid-app-demo-nexrqdv48xzbpdnwthqplp.streamlit.app/' }, { label: 'Code on GitHub', href: gh + 'trifid-portal-demo' }],
  },
];

/** Newest first. */
export const JOBS = [
  { role: 'AI Engineer', org: 'Future Legacy Real Estate', short: 'Future Legacy', place: 'Dubai', when: 'Jul 2026 to now', did: 'Building the brokerage its own CRM: leads, three pipelines and a tailored view for each of nine roles.' },
  { role: 'Freelance AI Engineer', org: 'Self-employed', short: 'Freelance', place: 'Dubai', when: 'Dec 2025 to now', did: 'Chatbots that remember, invoices that get their maths checked, and busywork handed to software.' },
  { role: 'AI Developer', org: 'Unique Asset Experts Real Estate', short: 'Unique Asset', place: 'Dubai', when: 'Dec 2025 to Jul 2026', did: 'Taught the CRM to rank leads, property records to answer questions, and contracts to summarise themselves.' },
  { role: 'AI Developer', org: 'Lazulite Technology Services', short: 'Lazulite', place: 'Dubai', when: 'Jul 2025 to Dec 2025', did: 'Built the platform that turns product pages into branded proposals, on the Claude API.' },
  { role: 'AI Engineer', org: 'Globe Capital Market', short: 'Globe Capital', place: 'Delhi', when: 'Mar 2024 to Jul 2025', did: 'Automated financial reports and added AI summaries, while finishing my master’s.' },
  { role: 'Data Analytics Intern', org: 'Prodigy InfoTech', short: 'Prodigy', place: 'Delhi', when: 'May 2023 to Jul 2023', did: 'Where it started: customer analytics in Python and SQL, dashboards in Power BI and Tableau.' },
];

/** Google skill badges. Add a link to one and its name becomes a link to the credential. */
export const CERTS: { name: string; learned: string; href?: string }[] = [
  { name: 'Multimodal RAG with Gemini', learned: 'Search across text, tables and images' },
  { name: 'Vertex AI Gemini API', learned: 'Gemini inside a real application' },
  { name: 'GenAI apps with Streamlit', learned: 'From prompt to a working web app' },
  { name: 'Gemini and Imagen', learned: 'Apps that read and create images' },
  { name: 'Prompt design in Vertex AI', learned: 'Prompts that behave the same way twice' },
];
export const LINKS = {
  email: 'jasmeet08virdi@gmail.com',
  linkedin: 'https://www.linkedin.com/in/jasmeet-kaur-virdi',
  github: 'https://github.com/Jasmeet0810',
  resume: '/Jasmeet_Kaur_Resume.pdf',
};
