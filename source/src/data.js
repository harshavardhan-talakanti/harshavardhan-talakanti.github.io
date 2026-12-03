// All site text lives here (taken from the written brief; nothing added).
export const person = {
  name: 'Harshavardhan Talakanti',
  role: 'Generative AI Engineer',
  location: 'Fremont, CA',
  line: 'I design and ship reliable, high-quality LLM and computer vision applications.'
};

export const projects = [
  {
    no: '01', company: 'Stitch Fix', title: 'AI Personalization & Style Visualization', dates: 'Jan 2025–Present',
    points: [
      'Python services and data pipelines for AI-powered personalization',
      'Evaluation, monitoring and iteration of generative models',
      'Optimized backend performance and cost for variable AI workloads'
    ]
  },
  {
    no: '02', company: 'Walmart', title: 'Product Recommendation ML', dates: 'Jun–Dec 2024',
    points: [
      'ML models for product recommendations and personalization',
      'Data pipelines and feature engineering',
      'Model evaluation, A/B testing, monitoring and logging'
    ]
  },
  {
    no: '03', company: 'Lenskart', title: 'AR Virtual Try-On', dates: 'Jul 2019–May 2022',
    points: [
      "Computer-vision pipelines — face detection, facial-landmark tracking, pose estimation — to align eyeglass frames on users' faces in real time on mobile"
    ]
  }
];

export const experience = [
  { company: 'Stitch Fix', role: 'Generative AI Engineer (Hybrid Contract)', place: 'San Francisco, CA', dates: 'Jan 2025–Present' },
  { company: 'Walmart', role: 'AI Engineer (Hybrid Contract)', place: 'Bentonville, AR', dates: 'Jun 2024–Dec 2024' },
  { company: 'Lenskart', role: 'Software Engineer', place: 'Bangalore, India', dates: 'Jul 2019–May 2022' }
];

export const skills = [
  ['Languages', ['Python', 'C++', 'SQL']],
  ['Generative AI & Vision', ['RAG', 'Prompt Engineering', 'Tool Calling', 'LangGraph Agents', 'RAGAS', 'LLM-as-Judge', 'OpenCV', 'MediaPipe', 'Face Landmarks', 'Pose Estimation']],
  ['Models', ['GPT-4o', 'Claude 3.5', 'Llama 3', 'Mistral', 'Gemini']],
  ['Frameworks', ['LangChain', 'LlamaIndex', 'Hugging Face Transformers', 'PyTorch', 'FastAPI']],
  ['Vector & Retrieval', ['Pinecone', 'Chroma', 'FAISS', 'Hybrid Search', 'Embeddings']],
  ['Cloud & Deployment', ['AWS', 'Azure', 'Docker', 'Kubernetes', 'CI/CD', 'LangSmith']]
];

export const education = [
  { degree: 'MS Information Technology and Management', school: 'Webster University', dates: 'Jan 2022–Apr 2024' },
  { degree: 'BE Electronics and Communications Engineering', school: 'Sathyabama University, Chennai', dates: '2015–2019' }
];
