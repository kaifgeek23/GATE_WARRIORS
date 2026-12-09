// GATE CS syllabus tree used to seed subjects → modules → topics → subtopics.
// est_hours is a planning estimate per topic for a student starting fresh.
// exam_weight is an approximate share of marks (used only for plan prioritisation).

export const subjects = [
  {
    slug: 'engineering-mathematics', name: 'Engineering Mathematics', icon: 'sigma', weight: 8,
    description: 'Linear algebra, calculus and probability & statistics.',
    modules: [
      { name: 'Linear Algebra', topics: [
        { slug: 'matrices-determinants', name: 'Matrices, Determinants & Rank', hours: 4, sub: ['Matrix operations', 'Determinants', 'Rank of a matrix', 'Systems of linear equations'] },
        { slug: 'eigenvalues', name: 'Eigenvalues & Eigenvectors', hours: 4, sub: ['Characteristic equation', 'Properties of eigenvalues', 'LU decomposition'] },
      ]},
      { name: 'Calculus', topics: [
        { slug: 'limits-continuity', name: 'Limits, Continuity & Differentiability', hours: 3, sub: ['Limits', 'Continuity', 'Differentiability'] },
        { slug: 'maxima-minima-integration', name: 'Maxima, Minima & Integration', hours: 4, sub: ['Mean value theorem', 'Maxima and minima', 'Definite integrals'] },
      ]},
      { name: 'Probability & Statistics', topics: [
        { slug: 'probability', name: 'Probability & Conditional Probability', hours: 5, sub: ['Axioms', 'Conditional probability', 'Bayes theorem'] },
        { slug: 'random-variables', name: 'Random Variables & Distributions', hours: 5, sub: ['Mean, median, mode, SD', 'Uniform, normal, exponential', 'Poisson, binomial'] },
      ]},
    ],
  },
  {
    slug: 'discrete-mathematics', name: 'Discrete Mathematics', icon: 'network', weight: 7,
    description: 'Logic, sets, relations, functions, combinatorics and graph theory.',
    modules: [
      { name: 'Logic', topics: [
        { slug: 'propositional-logic', name: 'Propositional Logic', hours: 3, sub: ['Connectives', 'Tautology & equivalence', 'Normal forms'] },
        { slug: 'first-order-logic', name: 'First-Order Logic', hours: 3, sub: ['Quantifiers', 'Inference rules'] },
      ]},
      { name: 'Sets & Algebra', topics: [
        { slug: 'sets-relations-functions', name: 'Sets, Relations & Functions', hours: 4, sub: ['Relations & properties', 'Equivalence relations', 'Partial orders & lattices', 'Functions'] },
        { slug: 'groups', name: 'Monoids & Groups', hours: 3, sub: ['Semigroups & monoids', 'Groups & subgroups'] },
      ]},
      { name: 'Combinatorics', topics: [
        { slug: 'counting', name: 'Counting & Recurrence Relations', hours: 4, sub: ['Permutations & combinations', 'Pigeonhole principle', 'Recurrences', 'Generating functions'] },
      ]},
      { name: 'Graph Theory', topics: [
        { slug: 'graph-theory', name: 'Graph Theory', hours: 5, sub: ['Connectivity', 'Matching', 'Colouring', 'Trees & planar graphs'] },
      ]},
    ],
  },
  {
    slug: 'digital-logic', name: 'Digital Logic', icon: 'cpu', weight: 5,
    description: 'Boolean algebra, combinational and sequential circuits, number representation.',
    modules: [
      { name: 'Boolean Algebra', topics: [
        { slug: 'boolean-algebra', name: 'Boolean Algebra & K-Maps', hours: 3, sub: ['Boolean identities', 'K-map minimisation', 'Canonical forms'] },
      ]},
      { name: 'Circuits', topics: [
        { slug: 'combinational-circuits', name: 'Combinational Circuits', hours: 3, sub: ['Multiplexers', 'Decoders', 'Adders'] },
        { slug: 'sequential-circuits', name: 'Sequential Circuits', hours: 4, sub: ['Flip-flops', 'Counters', 'Registers'] },
      ]},
      { name: 'Data Representation', topics: [
        { slug: 'number-representation', name: 'Number Representation & Arithmetic', hours: 3, sub: ['Two\'s complement', 'IEEE 754 floating point', 'Overflow'] },
      ]},
    ],
  },
  {
    slug: 'computer-organization', name: 'Computer Organization & Architecture', icon: 'server', weight: 8,
    description: 'Machine instructions, addressing modes, ALU, pipelining, memory hierarchy and I/O.',
    modules: [
      { name: 'Processor', topics: [
        { slug: 'instructions-addressing', name: 'Instructions & Addressing Modes', hours: 3, sub: ['Instruction formats', 'Addressing modes'] },
        { slug: 'pipelining', name: 'Pipelining', hours: 5, sub: ['Pipeline speedup', 'Hazards', 'Forwarding & stalls'] },
      ]},
      { name: 'Memory', topics: [
        { slug: 'cache-memory', name: 'Cache Memory', hours: 5, sub: ['Mapping techniques', 'Replacement policies', 'Write policies', 'Effective access time'] },
        { slug: 'main-memory-io', name: 'Main Memory, I/O & DMA', hours: 3, sub: ['Interrupts', 'DMA', 'Secondary storage'] },
      ]},
    ],
  },
  {
    slug: 'programming-data-structures', name: 'Programming & Data Structures', icon: 'braces', weight: 9,
    description: 'Programming in C, recursion, arrays, stacks, queues, linked lists, trees, heaps, graphs.',
    modules: [
      { name: 'Programming in C', topics: [
        { slug: 'c-programming', name: 'C Programming & Recursion', hours: 4, sub: ['Pointers', 'Parameter passing', 'Scope & storage classes', 'Recursion'] },
      ]},
      { name: 'Linear Structures', topics: [
        { slug: 'arrays-linked-lists', name: 'Arrays & Linked Lists', hours: 3, sub: ['Array addressing', 'Singly & doubly linked lists'] },
        { slug: 'stacks-queues', name: 'Stacks & Queues', hours: 3, sub: ['Stack applications', 'Queue & circular queue', 'Expression evaluation'] },
      ]},
      { name: 'Non-linear Structures', topics: [
        { slug: 'trees-bst', name: 'Trees & Binary Search Trees', hours: 5, sub: ['Traversals', 'BST operations', 'AVL trees'] },
        { slug: 'heaps', name: 'Binary Heaps', hours: 3, sub: ['Heapify', 'Heap operations'] },
        { slug: 'hashing', name: 'Hashing', hours: 2, sub: ['Collision resolution', 'Load factor'] },
      ]},
    ],
  },
  {
    slug: 'algorithms', name: 'Algorithms', icon: 'git-branch', weight: 8,
    description: 'Asymptotic analysis, sorting, searching, greedy, DP, divide & conquer, graph algorithms.',
    modules: [
      { name: 'Analysis', topics: [
        { slug: 'asymptotic-analysis', name: 'Asymptotic Analysis & Recurrences', hours: 4, sub: ['Big-O, Omega, Theta', 'Master theorem'] },
      ]},
      { name: 'Techniques', topics: [
        { slug: 'sorting-searching', name: 'Searching & Sorting', hours: 4, sub: ['Comparison sorts', 'Linear-time sorts', 'Binary search'] },
        { slug: 'divide-conquer', name: 'Divide & Conquer', hours: 3, sub: ['Merge sort', 'Quick sort analysis'] },
        { slug: 'greedy', name: 'Greedy Algorithms', hours: 3, sub: ['Huffman coding', 'Activity selection', 'Fractional knapsack'] },
        { slug: 'dynamic-programming', name: 'Dynamic Programming', hours: 5, sub: ['LCS', 'Matrix chain multiplication', '0/1 knapsack'] },
      ]},
      { name: 'Graph Algorithms', topics: [
        { slug: 'graph-traversal', name: 'Graph Traversals', hours: 3, sub: ['BFS', 'DFS', 'Topological sort'] },
        { slug: 'shortest-paths-mst', name: 'Shortest Paths & MST', hours: 5, sub: ['Dijkstra', 'Bellman-Ford', 'Prim & Kruskal'] },
      ]},
    ],
  },
  {
    slug: 'theory-of-computation', name: 'Theory of Computation', icon: 'workflow', weight: 8,
    description: 'Regular languages, finite automata, CFGs, PDAs, Turing machines and undecidability.',
    modules: [
      { name: 'Regular Languages', topics: [
        { slug: 'finite-automata', name: 'Finite Automata & Regular Expressions', hours: 5, sub: ['DFA & NFA', 'Regular expressions', 'Minimisation', 'Pumping lemma'] },
      ]},
      { name: 'Context-Free Languages', topics: [
        { slug: 'cfg-pda', name: 'Context-Free Grammars & PDA', hours: 5, sub: ['CFGs', 'Pushdown automata', 'Closure properties'] },
      ]},
      { name: 'Computability', topics: [
        { slug: 'turing-machines', name: 'Turing Machines & Undecidability', hours: 4, sub: ['Turing machines', 'Recursive & RE languages', 'Undecidable problems'] },
      ]},
    ],
  },
  {
    slug: 'compiler-design', name: 'Compiler Design', icon: 'file-code', weight: 5,
    description: 'Lexical analysis, parsing, syntax-directed translation, runtime environments, IR and optimisation.',
    modules: [
      { name: 'Front End', topics: [
        { slug: 'lexical-analysis', name: 'Lexical Analysis', hours: 2, sub: ['Tokens & lexemes', 'Regular definitions'] },
        { slug: 'parsing', name: 'Parsing', hours: 5, sub: ['FIRST & FOLLOW', 'LL(1)', 'LR(0), SLR, LALR, CLR'] },
        { slug: 'sdt', name: 'Syntax-Directed Translation', hours: 3, sub: ['S-attributed', 'L-attributed'] },
      ]},
      { name: 'Back End', topics: [
        { slug: 'ir-optimisation', name: 'Intermediate Code & Optimisation', hours: 3, sub: ['Three-address code', 'Basic blocks', 'Liveness & data flow'] },
      ]},
    ],
  },
  {
    slug: 'operating-systems', name: 'Operating Systems', icon: 'monitor', weight: 9,
    description: 'Processes, threads, scheduling, synchronisation, deadlock, memory management, file systems.',
    modules: [
      { name: 'Process Management', topics: [
        { slug: 'processes-threads', name: 'Processes & Threads', hours: 3, sub: ['Process states', 'Context switch', 'System calls'] },
        { slug: 'cpu-scheduling', name: 'CPU Scheduling', hours: 4, sub: ['FCFS, SJF, SRTF', 'Round robin', 'Priority scheduling'] },
        { slug: 'synchronization', name: 'Synchronisation', hours: 5, sub: ['Critical section', 'Semaphores', 'Classic problems'] },
        { slug: 'deadlocks', name: 'Deadlocks', hours: 4, sub: ['Necessary conditions', 'Banker\'s algorithm', 'Detection & recovery'] },
      ]},
      { name: 'Memory & Storage', topics: [
        { slug: 'memory-management', name: 'Memory Management & Virtual Memory', hours: 6, sub: ['Paging', 'TLB', 'Page replacement', 'Thrashing'] },
        { slug: 'file-systems', name: 'File Systems & Disk Scheduling', hours: 3, sub: ['Allocation methods', 'Disk scheduling'] },
      ]},
    ],
  },
  {
    slug: 'databases', name: 'Databases', icon: 'database', weight: 8,
    description: 'ER model, relational model, SQL, normalisation, file organisation, indexing, transactions.',
    modules: [
      { name: 'Design', topics: [
        { slug: 'er-relational-model', name: 'ER Model & Relational Model', hours: 3, sub: ['ER diagrams', 'Keys', 'Relational algebra', 'Tuple calculus'] },
        { slug: 'normalization', name: 'Normalisation', hours: 4, sub: ['Functional dependencies', 'Closure & keys', '1NF to BCNF', 'Lossless & dependency preserving'] },
      ]},
      { name: 'Querying', topics: [
        { slug: 'sql', name: 'SQL', hours: 4, sub: ['Joins', 'Aggregation', 'Nested queries'] },
      ]},
      { name: 'Storage & Transactions', topics: [
        { slug: 'indexing', name: 'File Organisation & Indexing', hours: 3, sub: ['B-trees', 'B+ trees', 'Index types'] },
        { slug: 'transactions', name: 'Transactions & Concurrency Control', hours: 5, sub: ['ACID', 'Serializability', 'Locking protocols', 'Recoverability'] },
      ]},
    ],
  },
  {
    slug: 'computer-networks', name: 'Computer Networks', icon: 'globe', weight: 8,
    description: 'Layering, data link, routing, IP, TCP/UDP, application layer protocols.',
    modules: [
      { name: 'Lower Layers', topics: [
        { slug: 'layering-data-link', name: 'Layering, Framing & Error Control', hours: 3, sub: ['OSI & TCP/IP', 'CRC', 'Flow control'] },
        { slug: 'sliding-window', name: 'Sliding Window Protocols', hours: 3, sub: ['Stop-and-wait', 'Go-back-N', 'Selective repeat'] },
        { slug: 'mac-ethernet', name: 'Medium Access & Ethernet', hours: 2, sub: ['CSMA/CD', 'Ethernet frame'] },
      ]},
      { name: 'Network Layer', topics: [
        { slug: 'ip-addressing', name: 'IP Addressing & Subnetting', hours: 4, sub: ['CIDR', 'Subnetting', 'Fragmentation'] },
        { slug: 'routing', name: 'Routing', hours: 3, sub: ['Distance vector', 'Link state'] },
      ]},
      { name: 'Transport & Application', topics: [
        { slug: 'tcp-udp', name: 'TCP & UDP', hours: 4, sub: ['Connection management', 'Congestion control'] },
        { slug: 'application-layer', name: 'Application Layer', hours: 2, sub: ['DNS', 'HTTP', 'SMTP, FTP'] },
      ]},
    ],
  },
  {
    slug: 'general-aptitude', name: 'General Aptitude', icon: 'brain', weight: 15,
    description: 'Verbal, quantitative, analytical and spatial aptitude (common to all GATE papers).',
    modules: [
      { name: 'Aptitude', topics: [
        { slug: 'verbal-aptitude', name: 'Verbal Aptitude', hours: 2, sub: ['Grammar', 'Vocabulary', 'Reading comprehension'] },
        { slug: 'quantitative-aptitude', name: 'Quantitative Aptitude', hours: 3, sub: ['Percentages & ratios', 'Data interpretation'] },
        { slug: 'analytical-aptitude', name: 'Analytical & Spatial Aptitude', hours: 2, sub: ['Logical reasoning', 'Patterns'] },
      ]},
    ],
  },
];
