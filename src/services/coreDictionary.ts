import type { DictionaryResult } from '../types/study';

interface CoreDictTuple {
  p: string; // phonetic
  pos: string; // part of speech
  zh: string; // Chinese meaning
  en: string; // English definition
  ex?: string; // optional example
}

const CORE_DICT_DATA: Record<string, CoreDictTuple> = {
  discipline: {
    p: '/ˈdɪsəplɪn/',
    pos: 'noun',
    zh: '纪律；自律；学科；训练',
    en: 'The practice of training people to obey rules or a code of behavior; controlled self-restraint.',
    ex: 'Reading slowly has become a quiet form of discipline.',
  },
  scroll: {
    p: '/skroʊl/',
    pos: 'verb',
    zh: '滚动浏览；卷起',
    en: 'To move displayed text or graphics up, down, or across on a screen.',
    ex: 'In an era of rapid scrolling, pausing feels rare.',
  },
  rapid: {
    p: '/ˈræpɪd/',
    pos: 'adjective',
    zh: '快速的；迅速的',
    en: 'Happening in a short time or at a fast pace.',
  },
  era: {
    p: '/ˈɪrə/',
    pos: 'noun',
    zh: '时代；纪元',
    en: 'A long and distinct period of history with a particular feature.',
  },
  quiet: {
    p: '/ˈkwaɪət/',
    pos: 'adjective',
    zh: '安静的；平静的；内敛的',
    en: 'Making little or no noise; calm and unhurried.',
  },
  pause: {
    p: '/pɔːz/',
    pos: 'verb',
    zh: '暂停；停顿',
    en: 'To interrupt action or speech briefly.',
  },
  passage: {
    p: '/ˈpæsɪdʒ/',
    pos: 'noun',
    zh: '段落；文章节选；通道',
    en: 'A short extract from a book or other piece of writing.',
  },
  translate: {
    p: '/trænsˈleɪt/',
    pos: 'verb',
    zh: '翻译；转化',
    en: 'To express the sense of words or text in another language.',
  },
  grammatical: {
    p: '/ɡrəˈmætɪkl/',
    pos: 'adjective',
    zh: '语法的；合乎文法的',
    en: 'Relating to grammar or obeying the rules of grammar.',
  },
  link: {
    p: '/lɪŋk/',
    pos: 'noun',
    zh: '联系；衔接；纽带',
    en: 'A relationship or connection between two things or ideas.',
  },
  subtle: {
    p: '/ˈsʌtl/',
    pos: 'adjective',
    zh: '微妙的；细微的；精妙的',
    en: 'So delicate or precise as to be difficult to analyze or describe.',
  },
  skim: {
    p: '/skɪm/',
    pos: 'verb',
    zh: '略读；浏览；撇去',
    en: 'To read something quickly so as to note only the important points.',
  },
  impression: {
    p: '/ɪmˈpreʃn/',
    pos: 'noun',
    zh: '印象；感想',
    en: 'An idea, feeling, or opinion about something or someone.',
  },
  deliberate: {
    p: '/dɪˈlɪbərət/',
    pos: 'adjective',
    zh: '深思熟虑的；刻意的；从容的',
    en: 'Done consciously and intentionally; careful and unhurried.',
  },
  cultivate: {
    p: '/ˈkʌltɪveɪt/',
    pos: 'verb',
    zh: '培养；陶冶；耕作',
    en: 'To try to acquire or develop a quality, sentiment, or skill.',
    ex: 'Deliberate translation helps us cultivate sensitivity to nuance.',
  },
  sensitivity: {
    p: '/ˌsensəˈtɪvəti/',
    pos: 'noun',
    zh: '敏感度；体察力',
    en: 'The quality or condition of being able to detect subtle changes or meanings.',
  },
  nuance: {
    p: '/ˈnjuːɑːns/',
    pos: 'noun',
    zh: '细微差别；微妙之处',
    en: 'A subtle difference in or shade of meaning, expression, or sound.',
  },
  unfamiliar: {
    p: '/ˌʌnfəˈmɪliər/',
    pos: 'adjective',
    zh: '不熟悉的；陌生的',
    en: 'Not known or recognized from prior experience.',
  },
  nested: {
    p: '/ˈnestɪd/',
    pos: 'adjective',
    zh: '嵌套的；层层套嵌的',
    en: 'Placed or stored one inside another, such as clauses within a sentence.',
  },
  clause: {
    p: '/klɔːz/',
    pos: 'noun',
    zh: '从句；分句；条款',
    en: 'A unit of grammatical organization consisting of a subject and predicate.',
  },
  obstacle: {
    p: '/ˈɑːbstəkl/',
    pos: 'noun',
    zh: '障碍；阻碍',
    en: 'A thing that blocks one’s way or prevents or hinders progress.',
  },
  invitation: {
    p: '/ˌɪnvɪˈteɪʃn/',
    pos: 'noun',
    zh: '邀请；引诱；契机',
    en: 'A written or verbal request inviting someone to do something.',
  },
  patient: {
    p: '/ˈpeɪʃnt/',
    pos: 'adjective',
    zh: '耐心的；坚韧的',
    en: 'Able to accept or tolerate delays or problems without becoming annoyed.',
  },
  habit: {
    p: '/ˈhæbɪt/',
    pos: 'noun',
    zh: '习惯；习性',
    en: 'A settled or regular tendency or practice, especially one hard to give up.',
  },
  bridge: {
    p: '/brɪdʒ/',
    pos: 'verb',
    zh: '弥合；架起桥梁；跨越',
    en: 'To make the difference or division between two things smaller or less severe.',
  },
  passive: {
    p: '/ˈpæsɪv/',
    pos: 'adjective',
    zh: '被动的；消极的',
    en: 'Accepting or allowing what happens without active response or effort.',
  },
  recognition: {
    p: '/ˌrekəɡˈnɪʃn/',
    pos: 'noun',
    zh: '识别；认出；认可',
    en: 'The action or process of recognizing or being recognized.',
  },
  active: {
    p: '/ˈæktɪv/',
    pos: 'adjective',
    zh: '主动的；积极的；活跃的',
    en: 'Engaging or ready to engage in physically or mentally energetic pursuits.',
  },
  expression: {
    p: '/ɪkˈspreʃn/',
    pos: 'noun',
    zh: '表达；措辞；神情',
    en: 'The process of making known one’s thoughts or feelings.',
  },
  rhythm: {
    p: '/ˈrɪðəm/',
    pos: 'noun',
    zh: '节奏；韵律',
    en: 'A strong, regular, repeated pattern of movement or sound.',
  },
  articulate: {
    p: '/ɑːrˈtɪkjəleɪt/',
    pos: 'verb',
    zh: '清晰地表达；阐明',
    en: 'To express an idea or feeling fluently and coherently.',
    ex: 'Articulate your own thoughts with greater clarity.',
  },
  clarity: {
    p: '/ˈklærəti/',
    pos: 'noun',
    zh: '清晰；明晰；清澈',
    en: 'The quality of being coherent, intelligible, and easy to understand.',
  },
  fluent: {
    p: '/ˈfluːənt/',
    pos: 'adjective',
    zh: '流利的；流畅的',
    en: 'Able to express oneself easily and articulately.',
  },
  fluency: {
    p: '/ˈfluːənsi/',
    pos: 'noun',
    zh: '流利度；流畅',
    en: 'The ability to speak or write a foreign language easily and accurately.',
  },
  innate: {
    p: '/ɪˈneɪt/',
    pos: 'adjective',
    zh: '天生的；固有的',
    en: 'Inborn; natural rather than learned.',
  },
  talent: {
    p: '/ˈtælənt/',
    pos: 'noun',
    zh: '天赋；才能',
    en: 'Natural aptitude or skill.',
  },
  consistently: {
    p: '/kənˈsɪstəntli/',
    pos: 'adverb',
    zh: '一贯地；始终如一地',
    en: 'In every case or on every occasion; steadily over time.',
  },
  consistency: {
    p: '/kənˈsɪstənsi/',
    pos: 'noun',
    zh: '连贯性；坚持不懈；一致性',
    en: 'Conformity in the application of something; steadfast adherence to the same habits.',
  },
  unpack: {
    p: '/ˌʌnˈpæk/',
    pos: 'verb',
    zh: '拆解分析；打开包裹',
    en: 'To analyze the elements of something complex in detail.',
  },
  complex: {
    p: '/kəmˈpleks/',
    pos: 'adjective',
    zh: '复杂的；复合的',
    en: 'Consisting of many different and connected parts.',
  },
  tricky: {
    p: '/ˈtrɪki/',
    pos: 'adjective',
    zh: '棘手的；微妙难懂的',
    en: 'Requiring care and skill because it is difficult or awkward.',
  },
  structure: {
    p: '/ˈstrʌktʃər/',
    pos: 'noun',
    zh: '结构；构造；句式',
    en: 'The arrangement of and relations between the parts or elements of something.',
  },
  margin: {
    p: '/ˈmɑːrdʒɪn/',
    pos: 'noun',
    zh: '页边空白；余地',
    en: 'The blank border on each side of the print on a page.',
  },
  revisit: {
    p: '/ˌriːˈvɪzɪt/',
    pos: 'verb',
    zh: '重温；再次审视',
    en: 'To come back to or consider a topic or word again.',
  },
  context: {
    p: '/ˈkɑːntekst/',
    pos: 'noun',
    zh: '语境；上下文；背景',
    en: 'The parts of something written or spoken that immediately precede and follow a word.',
  },
  compound: {
    p: '/kəmˈpaʊnd/',
    pos: 'verb',
    zh: '累积倍增；使复合',
    en: 'To combine or build upon over time so effects multiply.',
  },
  lasting: {
    p: '/ˈlæstɪŋ/',
    pos: 'adjective',
    zh: '持久的；长久的',
    en: 'Enduring or able to endure over a long period of time.',
  },
  reshape: {
    p: '/ˌriːˈʃeɪp/',
    pos: 'verb',
    zh: '重塑；改造',
    en: 'To shape or form differently or again.',
  },
  comprehend: {
    p: '/ˌkɑːmprɪˈhend/',
    pos: 'verb',
    zh: '理解；领悟',
    en: 'To grasp mentally; understand.',
  },
  elaborate: {
    p: '/ɪˈlæbəreɪt/',
    pos: 'verb',
    zh: '详细阐述；精心制作',
    en: 'To develop or present a theory or policy in detail.',
  },
  convey: {
    p: '/kənˈveɪ/',
    pos: 'verb',
    zh: '传达；表达；运送',
    en: 'To make an idea, impression, or feeling known or understandable to someone.',
  },
  derive: {
    p: '/dɪˈraɪv/',
    pos: 'verb',
    zh: '源自；推导出；获得',
    en: 'To obtain something from a specified source.',
  },
  distinguish: {
    p: '/dɪˈstɪŋɡwɪʃ/',
    pos: 'verb',
    zh: '区分；辨别',
    en: 'To recognize or treat someone or something as different.',
  },
  emphasize: {
    p: '/ˈemfəsaɪz/',
    pos: 'verb',
    zh: '强调；着重',
    en: 'To give special importance or prominence to something.',
  },
  evaluate: {
    p: '/ɪˈvæljueɪt/',
    pos: 'verb',
    zh: '评估；评价',
    en: 'To form an idea of the amount, number, or value of something.',
  },
  implement: {
    p: '/ˈɪmplɪment/',
    pos: 'verb',
    zh: '实施；贯彻',
    en: 'To put a decision, plan, or agreement into effect.',
  },
  indicate: {
    p: '/ˈɪndɪkeɪt/',
    pos: 'verb',
    zh: '表明；指示',
    en: 'To point out or show.',
  },
  interpret: {
    p: '/ɪnˈtɜːrprɪt/',
    pos: 'verb',
    zh: '诠释；口译；理解',
    en: 'To explain the meaning of information, words, or actions.',
  },
  maintain: {
    p: '/meɪnˈteɪn/',
    pos: 'verb',
    zh: '保持；维持；主张',
    en: 'To cause or enable a condition or state of affairs to continue.',
  },
  perceive: {
    p: '/pərˈsiːv/',
    pos: 'verb',
    zh: '感知；察觉；看待',
    en: 'To become aware or conscious of something.',
  },
  precise: {
    p: '/prɪˈsaɪs/',
    pos: 'adjective',
    zh: '精确的；严谨的',
    en: 'Marked by exactness and accuracy of expression or detail.',
  },
  relevant: {
    p: '/ˈreləvənt/',
    pos: 'adjective',
    zh: '相关的；切题的',
    en: 'Closely connected or appropriate to what is being done or considered.',
  },
  significant: {
    p: '/sɪɡˈnɪfɪkənt/',
    pos: 'adjective',
    zh: '重要的；显著的；意味深长的',
    en: 'Sufficiently great or important to be worthy of attention.',
  },
  sustain: {
    p: '/səˈsteɪn/',
    pos: 'verb',
    zh: '维持；支撑；承受',
    en: 'To strengthen or support physically or mentally over time.',
  },
  transform: {
    p: '/trænsˈfɔːrm/',
    pos: 'verb',
    zh: '彻底改变；转变',
    en: 'To make a thorough or dramatic change in form or character.',
  },
};

export function lookupCoreDictionary(word: string): DictionaryResult | null {
  const entry = CORE_DICT_DATA[word.toLowerCase()];
  if (!entry) return null;
  return {
    word: word.toLowerCase(),
    phonetic: entry.p,
    audioUrl: '',
    zhMeaning: entry.zh,
    meanings: [
      {
        partOfSpeech: entry.pos,
        definitions: [
          {
            definition: entry.en,
            example: entry.ex,
          },
        ],
      },
    ],
    fromOfflineCache: true,
  };
}

export const CORE_DICT_SIZE = Object.keys(CORE_DICT_DATA).length;
