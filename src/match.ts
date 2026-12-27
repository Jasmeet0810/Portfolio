import { CORPUS, TEXTS } from './corpus';
import { embed, search, type Embedder } from './embed';

/** A skill, the words job posts use for it, and the real work behind it. */
type Skill = { name: string; says: RegExp; proof: string; to: string; work?: string[] };
const s = (name: string, says: string, proof: string, to: string, ...work: string[]): Skill => ({ name, says: new RegExp(`(?<![a-z0-9])(?:${says})(?![a-z0-9])`, 'i'), proof, to, work });

const SKILLS: Skill[] = [
  s('RAG', 'rag|retrieval[- ]augmented(?: generation)?', 'Property, owner and tenant records that answer questions in plain English.', '/work/property', 'property'),
  s('Vector search', 'vector (?:search|stores?|databases?|dbs?)|embeddings?|semantic search', 'Vector search over property records, and the search on this site.', '/work/property', 'property'),
  s('LLMs', 'llms?|large language models?|gen(?:erative)? ?ai|gpt(?:-?\\d\\w*)?|openai|claude|anthropic|gemini|llama ?\\d?|ollama', 'Claude writes the proposals, Gemini answers property questions, and Llama runs locally.', '/work/proposal', 'proposal', 'property', 'pricing'),
  s('LangChain', 'lang ?chain|lang ?graph', 'LangChain connects the property records to Gemini.', '/work/property', 'property', 'proposal'),
  s('Prompt engineering', 'prompts|prompting|prompt (?:engineering|design)', 'Prompts that return the same fixed shape for every slide deck.', '/work/proposal', 'proposal'),
  s('Agents', '(?:ai|llm|autonomous) agents?|agentic|multi-agent', 'Chatbots and agents with memory, built for freelance clients.', '/experience'),
  s('Chatbots', 'chat ?bots?|conversational(?: ai)?|virtual assistants?', 'Chatbots that remember the conversation and look up answers.', '/experience'),
  s('Structured outputs', 'structured outputs?|function calling|hallucinations?|grounded|grounding|guardrails?', 'Every fact needs a quote that exists in the contract. No match, no fact.', '/work/tenancy', 'tenancy', 'invoice'),
  s('Document AI', 'ocr|document (?:ai|intelligence|processing|understanding|extraction)|unstructured (?:data|documents?)', 'Invoices and quotations read from PDFs, scans and photos.', '/work/invoice', 'invoice', 'pricing', 'tenancy'),
  s('Python', 'python', 'My main language, behind most of these projects.', '/work/tenancy', 'tenancy', 'invoice', 'pricing', 'scoring'),
  s('FastAPI', 'fast ?api', 'Lead scores served to a CRM through FastAPI.', '/work/scoring', 'scoring', 'tenancy', 'invoice', 'pricing'),
  s('Flask', 'flask', 'The service behind the proposal generator.', '/work/proposal', 'proposal'),
  s('APIs', 'rest(?:ful)?(?: ?apis?)?|apis?|back ?-?end|microservices?', 'APIs for lead scoring, quotations and contracts.', '/work/scoring', 'scoring', 'pricing'),
  s('PostgreSQL', 'postgres(?:ql)?|relational databases?', 'Lead scores are stored in PostgreSQL.', '/work/scoring', 'scoring', 'invoice', 'proposal'),
  s('SQL', 'sql(?: server)?|mssql|pl/sql', 'PostgreSQL, SQL Server and PL/SQL, since my first analytics job.', '/experience', 'scoring'),
  s('Redis', 'redis', 'Tracks the background job that builds each slide deck.', '/work/proposal', 'proposal'),
  s('React', 'react(?:\\.?js)?(?! native)|front ?-?end|full ?-?stack', 'A brokerage CRM with screens for nine roles.', '/work/crm', 'crm', 'proposal'),
  s('TypeScript', 'typescript|javascript', 'The CRM web app, typed from end to end.', '/work/crm', 'crm'),
  s('Web apps', 'web (?:apps?|applications?)|pwa|progressive web apps?|tailwind(?: ?css)?', 'An installable CRM for desktop and phone.', '/work/crm', 'crm'),
  s('C# and .NET', 'c#|\\.net(?: core)?|asp\\.net(?: core)?', 'On my resume, next to Python and TypeScript.', '/contact'),
  s('Testing', 'unit tests?|automated tests?|software testing|test automation|writ(?:e|ing) tests|playwright|vitest|pytest|tdd', 'Main flows, accessibility and phone layouts are tested automatically.', '/work/crm', 'crm', 'tenancy', 'invoice'),
  s('Accessibility', 'accessibility|wcag', 'The CRM is tested against WCAG AA.', '/work/crm', 'crm'),
  s('Node.js', 'node(?:\\.?js)?|express(?:\\.?js)', 'An open-source proposal tool with an Express server.', 'https://github.com/Jasmeet0810/leap-ai-proposal'),
  s('CI/CD', 'ci ?/ ?cd|github actions|continuous (?:integration|deployment|delivery)', 'Every push to GitHub puts a new version of this site live.', 'https://github.com/Jasmeet0810/Portfolio'),
  s('Docker', 'docker|containeri[sz](?:ed|ation)', 'I package AI services with Docker for deployment.', '/experience'),
  s('AWS', 'aws|amazon web services', 'I deploy with AWS and Google Cloud.', '/experience'),
  s('Google Cloud', 'gcp|google cloud|vertex(?: ai)?', 'Five Google badges on Gemini and Vertex AI.', '/experience'),
  s('Git', 'git|github|gitlab|version control', 'My public code is on GitHub.', '/work/tenancy', 'tenancy'),
  s('PyTorch and TensorFlow', 'pytorch|tensorflow|keras', 'Three models trained on brain signals for my paper.', '/work/eeg', 'eeg', 'digits'),
  s('Machine learning', 'machine learning|ml|scikit-?learn|sklearn|deep learning|neural networks?|transformers?|lstm|cnns?', 'A paper comparing LSTM, CNN-LSTM and Transformer models.', '/research', 'eeg', 'digits'),
  s('Time series', 'time[- ]series|signal processing', 'EEG signals from two labs, tested on people the model never met.', '/research', 'eeg'),
  s('NLP', 'nlp|natural language(?: processing| understanding)?|text (?:classification|mining)|summari[sz]ation', 'Contracts summarised, searched and questioned in plain English.', '/work/property', 'property', 'tenancy'),
  s('Image models', 'computer vision|image (?:recognition|classification)', 'A network that reads handwriting in your browser.', '/work/digits', 'digits'),
  s('Pandas', 'pandas|numpy', 'Ad campaign numbers worked out with Pandas.', '/work/campaign', 'campaign'),
  s('Data analysis', 'data anal(?:ysis|ytics|yst)|analytics|dashboards?|power ?bi|tableau|streamlit|data visuali[sz]ation', 'Dashboards in Power BI, Tableau and Streamlit.', '/work/campaign', 'campaign'),
  s('CRM', 'crms?|lead (?:scoring|management)|sales (?:tools|pipelines?)', 'I build a brokerage’s own CRM, and scored leads for another.', '/work/crm', 'crm', 'scoring'),
  s('Automation', 'automat(?:e|es|ed|ing|ion)', 'Proposals, reports and content that used to be made by hand.', '/work/proposal', 'proposal'),
  s('Integration', 'integrat(?:e|es|ed|ing|ions?)|third[- ]party', 'AI services connected to a CRM through REST APIs.', '/work/scoring', 'scoring'),
  s('Real estate', 'real estate|property (?:market|industry|sector|management)|proptech|brokerage', 'Two Dubai property companies so far.', '/experience', 'crm', 'property'),
  s('Finance', 'financial (?:services|reports?|reporting|data|sector|industry)', 'Financial reports and AI summaries at Globe Capital in Delhi.', '/experience'),
  s('Research', 'publications?|research papers?|peer[- ]reviewed', 'A paper accepted at IEEE ICCCNT 2025.', '/research', 'eeg'),
  s('Degree', "(?:bachelor|master)(?:['’]?s)?(?: degree)?|b\\.?sc|m\\.?sc|b\\.?tech|m\\.?tech|degree in", 'MSc in AI and Data Analytics, BSc in Information Technology.', '/experience'),
  s('Based in Dubai', 'dubai|uae(?! nationals?| driv)|united arab emirates', 'I live and work in Dubai.', '/contact'),
];
const named = (list: Record<string, string>) => Object.entries(list).map(([name, says]) => ({ name, says: new RegExp(`(?<![a-z0-9])(?:${says})(?![a-z0-9+])`, 'i') }));
/** Tools I have worked with that have no public project behind them yet. */
const USED = named({
  Kubernetes: 'kubernetes|k8s', Azure: 'azure', 'Hugging Face': 'hugging ?face', 'Fine-tuning': 'fine-? ?tun(?:e|ed|ing)|lora|qlora|peft', LlamaIndex: 'llama ?index', Chroma: 'chroma ?(?:db)?', FAISS: 'faiss', Pinecone: 'pinecone', pgvector: 'pgvector', 'Next.js': 'next\\.?js', MongoDB: 'mongo(?:db)?', n8n: 'n8n',
});
/** Things job posts often ask for that nothing on this site shows. */
const GAPS = named({
  Java: 'java', Go: 'golang', Rust: 'rust', 'C++': 'c\\+\\+', Scala: 'scala', Spark: 'spark|pyspark', Hadoop: 'hadoop', Airflow: 'airflow', Kafka: 'kafka', Databricks: 'databricks', Snowflake: 'snowflake', dbt: 'dbt',
  MLOps: 'ml ?ops|mlflow|kubeflow|sagemaker', Bedrock: 'bedrock', Terraform: 'terraform', Jenkins: 'jenkins', Angular: 'angular', Vue: 'vue(?:\\.?js)?', Elasticsearch: 'elastic ?search', GraphQL: 'graphql',
  Weaviate: 'weaviate', Qdrant: 'qdrant', Milvus: 'milvus', RLHF: 'rlhf', 'Reinforcement learning': 'reinforcement learning', CrewAI: 'crew ?ai', AutoGen: 'autogen', MCP: 'mcp|model context protocol',
  Zapier: 'zapier', Salesforce: 'salesforce', HubSpot: 'hubspot', SAP: 'sap', Odoo: 'odoo', 'React Native': 'react native', Flutter: 'flutter', iOS: 'ios|swiftui', Kotlin: 'kotlin', PHP: 'php|laravel', Ruby: 'ruby', 'Speech AI': 'speech|voice (?:ai|agents?|bots?)|text-to-speech', OpenCV: 'opencv|yolo', Arabic: 'arabic', 'Driving licence': "driv(?:ing|er['’]?s) licen[cs]e", 'UAE nationality': 'uae nationals?|emiratis?', PhD: 'ph\\.?d|doctorate',
});

export type Row = {
  line: string;
  /** shown: real work behind all of it. part: some of it. used: worked with, no project to show. related: no named skill, but close work. open: nothing here shows it. dates: it asks for years. */
  state: 'shown' | 'part' | 'used' | 'related' | 'open' | 'dates';
  found: { name: string; proof: string; to: string; work: string[] }[];
  used: string[]; missing: string[];
};
const PERKS = /\b(salary|benefits?|insurance|visa|annual leave|perks|bonus|equal opportunit|air ?tickets?|allowance|paid time|apply (?:now|today|via|by)|send your (?:cv|resume)|we offer|what we offer|about (?:us|the company)|job type|office (?:hours|location))\b/i;
const TECH = /comput|technical|technology|engineer|data|information|intelligence|\bai\b|\bit\b|software|machine|math|related/i;
const EITHER = /\bor\b|\/|\be\.?g\b|such as|similar|\bone of\b|\blike\b|\bany\b/i;
const YEARS = /(\d+)\s*(?:\+|plus|or more)?\s*(?:(?:-|–|to)\s*\d+\s*\+?\s*)?(?:years?|yrs?)/i;
const MAX = 40;

/** One requirement per bullet or sentence. */
export function readJob(text: string): string[] {
  const seen = new Set<string>();
  return text.split(/\n+|[•●▪◦;]|(?<=[a-z)\d][.!?])\s+(?=[A-Z])/)
    .map((x) => x.replace(/^[\s\-–—*·>]+/, '').replace(/^\d+[.)]\s+/, '').trim())
    .filter((x) => { const k = x.toLowerCase(); if (x.length < 2 || x.endsWith(':') || PERKS.test(x) || seen.has(k)) return false; seen.add(k); return true; });
}

/** How close a line without a named skill must be to count as related. */
export const CLOSE = 0.44;
export function matchJob(text: string, e: Embedder | null, vecs: Float32Array[] | null) {
  const rows: Row[] = [];
  let skipped = 0;
  for (const line of readJob(text)) {
    if (rows.length >= MAX) break;
    const found = SKILLS.filter((k) => k.says.test(line) && (k.name !== 'Degree' || TECH.test(line))).map(({ name, proof, to, work = [] }) => ({ name, proof, to, work }));
    const missing = GAPS.filter((g) => g.says.test(line)).map((g) => g.name), used = USED.filter((g) => g.says.test(line)).map((g) => g.name), years = line.match(YEARS);
    // Years are a fact, so they get my dates and never a tick.
    if (years) { rows.push({ line, state: 'dates', found: [{ name: 'Experience', proof: 'My first AI Engineer role began in March 2024.', to: '/experience', work: [] }, ...found], used, missing }); continue; }
    if (found.length || used.length || missing.length) { rows.push({ line, found, used, missing, state: !missing.length ? (found.length ? 'shown' : 'used') : !found.length && !used.length ? 'open' : EITHER.test(line.replace(/ci ?\/ ?cd|pl\/sql|a\/b|and\/or/gi, '')) ? (found.length ? 'shown' : 'used') : 'part' }); continue; }
    if (e && vecs && line.split(/\s+/).length > 3) {
      const [top] = search(e, line, TEXTS, vecs), c = CORPUS[top.i];
      if (top.score >= CLOSE) { rows.push({ line, state: 'related', found: [{ name: c.title, proof: c.text, to: c.to, work: [c.to.replace('/work/', '')].filter((w) => c.to.startsWith('/work/') && w) }], used: [], missing: [] }); continue; }
    }
    skipped++;
  }
  return { rows, skipped };
}
export const embedFacts = (e: Embedder) => TEXTS.map((t) => embed(e, t));

export const SAMPLE = `AI Engineer, Dubai
Build RAG systems over our internal documents
Strong Python, with FastAPI or Flask
Work with LLMs such as Claude, GPT or Gemini
Connect AI features to our CRM through REST APIs
React and TypeScript for internal tools
Experience with Docker and Terraform
Fine-tune open source models
2+ years of experience in AI or software
Bachelor’s degree in a technical field`;
