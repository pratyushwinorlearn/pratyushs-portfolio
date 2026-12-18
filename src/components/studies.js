// Repository evidence and locally generated figures are bundled with the article reader.
export const studies = {
  persona: {
    title: 'Persona.ai', field: 'Conversational AI', repo: 'persona-ai', video: 'persona',
    lead: 'A technical interview with a hiring manager rendered in Unreal Engine.',
    cover: 'persona11', caption: 'Payton in a live interview session.',
    problem: 'A question bank can test recall. It rarely asks a candidate to explain the weakest part of an answer.',
    build: 'I built a browser interview that carries the role, experience level and conversation history into the next turn. Payton, a streamed MetaHuman, delivers the questions.',
    flow: ['React client', 'Express session', 'Groq evaluation', 'Speech and visemes', 'UE5 stream'],
    detail: 'The interview service separates initial questions, topic follow-ups and cross-questions. WebRTC carries the rendered interview back to the browser. A data channel coordinates lip movements with speech.',
    figures: [['persona2', 'The interview workspace pairs the streamed character with a response area.']],
    result: 'A session ends with a debrief covering technical depth, communication, structure and confidence. The recording shows the conversation interface. No independent scoring benchmark is available.',
    source: 'backend/src/services/ai.service.js'
  },
  hatemm: {
    title: 'HateMM', field: 'Multimodal learning', repo: 'HateMM', video: 'hatemm',
    lead: 'How much does a caption change what an image means?',
    cover: 'hatemm6', caption: 'The moderation interface with separate image and caption inputs.',
    problem: 'A post can place its most important words inside an image. A classifier that reads only the accompanying caption misses that evidence.',
    build: 'I trained a classifier with three inputs. A vision transformer reads the picture. RoBERTa encodes both the caption and text recovered with EasyOCR.',
    flow: ['Image + caption', 'ViT / OCR / RoBERTa', 'Projection', 'Gated attention', 'Two classes'],
    detail: 'The fusion module learns how strongly to weight each stream. I tested the trained model again with individual streams removed to see which evidence changed the ranking.',
    figures: [['roc_curve', 'Threshold sweep on the saved test run.'], ['confusion_matrix', 'Where the two classes were confused.']],
    result: 'The saved run scored 0.6757 AUROC and 0.6067 macro F1. Removing the caption reduced AUROC to 0.5977. Removing the image raised it to 0.6975, a reason to investigate the visual branch further.',
    bars: [['All inputs',67.57],['No image',69.75],['No caption',59.77]], metric: 'AUROC × 100',
    source: 'Local test_metrics.json and ablation_table.txt · models/hatemm.py'
  },
  blindnav: {
    title: 'BlindNav', field: 'Assistive computer vision', repo: 'BlindNav', video: 'blindnav',
    lead: 'Indoor directions that pair route guidance with nearby obstacle alerts.',
    cover: 'blindnav11', caption: 'A route update in the WalkAble prototype.', portrait: true,
    problem: 'Satellite positioning struggles inside buildings. A useful instruction also has to account for an obstacle that was absent when the route was mapped.',
    build: 'I combined Wi-Fi signal fingerprints and sensor readings with a route planner. A separate on-device detector watches the camera view for hazards.',
    flow: ['Wi-Fi scan', 'Smoothed location', 'Route planner', 'Speech + haptics'],
    detail: 'The React Native navigation screen imports a prediction smoother, sensor fusion and a pathfinding module. TensorFlow Lite handles visual detection locally. Expo Speech and haptics provide feedback without requiring the user to read a map.',
    figures: [['blindnav2', 'Destination selection before guidance starts.']],
    result: 'The demo shows a selected destination, obstacle warnings and a step instruction. It demonstrates the interaction, without establishing positioning accuracy or safety in general use.',
    source: 'app/(tabs)/navigate.tsx · src/ObstacleDetector.tsx'
  },
  'movie-digger': {
    title: 'Movie Digger', field: 'Information retrieval', repo: 'Movie-Digger', video: 'movie-digger',
    lead: 'Finding a film from a fragment of its title and a handful of clues.',
    cover: 'output', caption: 'Ranked matches in the original Jupyter notebook.',
    problem: 'A viewer might remember a decade or a genre more clearly than the exact title. Exact string matching leaves little room for that uncertainty.',
    build: 'I made a MovieLens search notebook with title ranking, up to four genre inputs, year filtering and paginated results.',
    flow: ['MovieLens CSV', 'Clean titles', 'TF-IDF', 'Cosine similarity', 'Widget table'],
    detail: 'Pandas handles the catalogue. The notebook compares the query vector with title vectors and selects scores above 0.1. Widget observers rerun the search when a filter changes.',
    figures: [['starting', 'The starting view before narrowing the search.']],
    result: 'The notebook can switch to strict genre filtering and move through a ranked list without rerunning cells manually. Its similarity score measures title overlap, not predicted viewer preference.',
    source: 'movie_recommendations.ipynb'
  },
  glyph: {
    title: 'GLYPH', field: 'Emergent communication', repo: 'GLYPH',
    lead: 'Can two neural agents invent a visual language from scratch?',
    cover: '07-vocabulary-atlas', caption: 'A vocabulary atlas of the marks agents learned to send.',
    problem: 'Two agents can appear to communicate by exploiting accidental similarities in their inputs. A stronger test changes the rendering and breaks the link between message and target.',
    build: 'I gave one network a target and a drawing surface. A second network sees only the resulting pixels and four candidates. The agents learn together without a supplied alphabet.',
    flow: ['Hidden target', 'CNN sender', 'Six stroke slots', 'Pixel canvas', 'CNN receiver'],
    detail: 'In the independent-instance test, the sender and listener see different renderings of the same concept. The later conversation interface lets the listener draw its selection back to the sender for a second interpretation.',
    figures: [['03-connected-exchange','A return drawing lets the sender check what the listener understood.'],['03-how-it-works','The two-way exchange, step by step.']],
    result: 'In the Phase 1 shape experiment, the soft channel produced 4,073 correct decisions in 4,096 independent-instance episodes. Shuffling messages brought performance close to the 25% chance level. This is a controlled shape task.',
    bars: [['Soft canvas',99.44],['Binary canvas',99.46],['Shuffled',24.44],['Blank',24.68]], metric: 'Independent-instance accuracy (%)',
    source: 'RESULTS.md · PHASE7_REPORT.md · glyph/agents.py'
  },
  receipt: {
    title: 'ReceiptQA', field: 'Vision and language', repo: 'receipt-vqa',
    lead: 'Teaching a 500M vision-language model to read the fine print.',
    cover: 'examples', caption: 'Examples from the receipt question-answering evaluation.',
    problem: 'A receipt can contain many plausible prices. To answer a question about change or tax, the model has to associate the number with the right line.',
    build: 'I adapted SmolVLM-500M-Instruct with rank-16 QLoRA for two epochs on CORD v2, using image splitting and a 1,536-pixel longest edge.',
    flow: ['CORD v2', 'Image tiles', 'SmolVLM', 'QLoRA adapter', 'Answer string'],
    detail: 'I split by receipt so questions about a single purchase stayed together. Exact match tests the complete answer. ANLS gives partial credit for small character differences.',
    figures: [['em_by_type','Item lists remained harder than single numeric fields.'],['overall_em','The original comparison with the two baselines.']],
    result: 'On 809 questions from 100 held-out receipts, exact match reached 84.4%. The paired bootstrap estimate of the gain over zero-shot was 30.7 percentage points with a 95% interval of 26.5 to 35.0 points.',
    bars: [['Zero-shot',53.8],['Prompted',52],['QLoRA',84.4]], metric: 'Exact match (%)',
    source: 'README.md · docs/EVALUATION.md'
  },
  combat: {
    title: 'Adaptive Combat', field: 'Reinforcement learning', repo: 'Adaptive-Combat-Simulation',
    lead: 'Training a sword-fighting opponent and running the policy inside Unity.',
    cover: 'gameplay', caption: 'A duel against the exported policy.',
    problem: 'A combat agent has to decide when an attack is worth the risk. A good decision also depends on distance, timing and the opposing fighter’s state.',
    build: 'I connected a Unity 6 combat scene to ML-Agents. A PPO policy selects combat actions and the animator and sword colliders resolve what happens next.',
    flow: ['Arena state', 'Observations', 'PPO policy', 'Combat action', 'Event reward'],
    detail: 'The reward controller accounts for damage, blocks and dodges. The training configuration rewards a successful dodge by 0.15 and penalizes an attack that gets dodged by 0.10.',
    figures: [['unity_scene','The arena in the Unity editor.'],['training_reward','Logged mean reward at 5,000-step intervals.']],
    result: 'The documented run completed 200,000 steps and produced an ONNX policy for in-game inference. Training reward does not measure win rate against human players.',
    source: 'Assets/Scripts/AI/AdaptiveCombatAgent.cs · README.md'
  },
  rag: {
    title: 'Portfolio RAG', field: 'Retrieval and NLP', repo: 'portfolio-rag-backend',
    lead: 'The path from a question on this desktop to a streamed answer.',
    cover: 'docs', caption: 'The local FastAPI chat contract.',
    problem: 'A general language model has no reliable record of my own project decisions. Those details live in a changing set of Markdown documents.',
    build: 'I built a retrieval service that splits those documents at section headings and indexes the resulting passages with BM25.',
    flow: ['Question', 'BM25 ranking', 'First five', 'Prompt', 'SSE stream'],
    detail: 'The chat route requests up to 20 candidates. The current rerank function keeps the first five in their existing order. FastAPI streams text from the selected provider. The local configuration uses Ollama with Qwen2.5 7B.',
    result: 'The desktop assistant renders partial replies and supports cancellation. A missing service produces an in-app error. The deployed service and the local API are separate, and no retrieval accuracy score has been established.',
    source: 'api/main.py · retrieval/hybrid_search.py · retrieval/rerank.py'
  },
  echo: {
    title: 'Project Echo', field: 'Speech and automation', repo: 'project-echo',
    lead: 'A desktop teleprompter that follows the speaker through a script.',
    cover: 'echo', caption: 'The Project Echo desktop identity.',
    problem: 'A timed teleprompter drifts when a speaker pauses, improvises or returns to an earlier point.',
    build: 'I paired a floating script window with live Deepgram transcription and a dashboard for managing scripts. A manual capture action can turn a spoken question into a draft answer.',
    flow: ['Speech', 'Deepgram', 'Script alignment', 'Reading position'],
    detail: 'The Electron knowledge controller also supports a separate document workflow. Imported project files are split into passages, ranked locally with BM25 and supplied as context for a response.',
    result: 'The pre-release build combines live tracking, saved scripts and local passage search. Windows is the primary validation target. Audio capture support varies across platforms.',
    source: 'README.md · electron/knowledge/knowledgeController.cjs'
  }
}
