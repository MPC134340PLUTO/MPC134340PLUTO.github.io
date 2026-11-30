export const subjects={
 algorithm:'算法与数据结构',web:'网站开发',software:'软件工程',network:'计算机网络',ai:'人工智能',
 physics:'数学与物理',data:'数据分析',python:'Python',research:'科研方法',english:'学术英语',
 writing:'写作与表达',design:'设计与创作',product:'项目管理'
};
export const floors=[
 {id:'LA',key:'library',title:'无限书库',room:'catalog',detail:'按主题浏览书脊，检索文章正文。'},
 {id:'RE',key:'reading',title:'私人阅览馆',room:'reading',detail:'翻阅书册、做摘录与管理文献抽屉。'},
 {id:'HU',key:'hub',title:'知识中枢',room:'graph',detail:'查找真实关系、追踪路径并漫游。'},
 {id:'WK',key:'workshop',title:'创作与研究工坊',room:'projects',detail:'管理项目和版本，使用通用数据实验台。'}
];
export const articleSubjects={
 'binary-search':['algorithm','physics'],'paper-reading':['research','english','writing'],
 'astro-workflow':['web','software'],'server-setup':['network','software'],
 'tcp-udp':['network'],'website-modifications':['web','design']
};
export const concepts=[
 ['index','有序搜索','algorithm','满足单调条件时，二分可以舍去不可能含解的半个区间。','/archive/articles/binary-search/'],
 ['replication','复现记录','research','记录问题、方法、结果及环境，保留可供核对的输入和步骤。','/archive/articles/paper-reading/'],
 ['route','静态路由','web','使用构建期生成的页面路径组织入口。','/archive/articles/astro-workflow/'],
 ['transport','传输协议','network','按可靠性、顺序、吞吐或时延需求选择适当协议。','/archive/articles/tcp-udp/'],
 ['version','版本档案','software','记录变更与可恢复的构建状态。','/archive/articles/website-modifications/'],
 ['doi','数字对象标识符','research','用于持续标识数字对象。数据能否公开下载仍取决于来源。','https://www.crossref.org/documentation/retrieve-metadata/rest-api/'],
 ['provenance','数据出处','data','追踪输入、处理步骤和生成条件，便于复核。','/archive/articles/paper-reading/']
];
const references={
 web:'https://docs.astro.build/',network:'/archive/articles/tcp-udp/',algorithm:'/archive/articles/binary-search/',
 english:'/archive/articles/paper-reading/',data:'https://docs.python.org/3/library/statistics.html',
 python:'https://docs.python.org/3/tutorial/',research:'https://www.crossref.org/'
};
export const sourceFor=id=>references[id]||'/archive/';
export const briefs=[];
