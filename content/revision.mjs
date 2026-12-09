// Flashcards and interactive-activity content (original).

export const flashcards = {
  'matrices-determinants': [
    ['When does $Ax = b$ have a unique solution?', 'When $\\text{rank}(A) = \\text{rank}([A|b]) = n$ (number of unknowns).'],
    ['$\\det(kA)$ for an $n \\times n$ matrix?', '$k^n \\det A$'],
  ],
  'eigenvalues': [
    ['Sum and product of eigenvalues?', 'Sum = trace, product = determinant.'],
    ['Eigenvalues of a triangular matrix?', 'Its diagonal entries.'],
  ],
  'probability': [['Bayes theorem?', '$P(B\\mid A) = P(A\\mid B)P(B)/P(A)$']],
  'random-variables': [['Mean and variance of Binomial($n,p$)?', 'Mean $np$, variance $np(1-p)$.']],
  'propositional-logic': [['Contrapositive of $p \\to q$?', '$\\neg q \\to \\neg p$ (equivalent to the original).']],
  'sets-relations-functions': [['Equivalence relation = ?', 'Reflexive + symmetric + transitive.'], ['Number of symmetric relations on $n$ elements?', '$2^{n(n+1)/2}$']],
  'graph-theory': [['Euler formula for connected planar graphs?', '$V - E + F = 2$'], ['When does an Euler circuit exist?', 'Connected and every vertex has even degree.']],
  'number-representation': [["Range of $n$-bit two's complement?", '$-2^{n-1}$ to $2^{n-1}-1$']],
  'pipelining': [['Time for $n$ instructions on a $k$-stage pipeline?', '$(k + n - 1)\\tau$'], ['Which hazard can forwarding not fully remove?', 'Load-use (load followed immediately by a dependent instruction).']],
  'cache-memory': [['Index bits in a set-associative cache?', '$\\log_2(\\text{cache size} / (\\text{block size} \\times \\text{ways}))$']],
  'trees-bst': [['Leaves vs degree-2 nodes in a binary tree?', '$n_0 = n_2 + 1$'], ['Number of BSTs with $n$ keys?', 'Catalan number $\\frac{1}{n+1}\\binom{2n}{n}$']],
  'heaps': [['Time to build a heap bottom-up?', '$O(n)$']],
  'asymptotic-analysis': [['Master theorem case when $f(n) = \\Theta(n^{\\log_b a})$?', '$T(n) = \\Theta(n^{\\log_b a} \\log n)$']],
  'sorting-searching': [['Lower bound for comparison sorting?', '$\\Omega(n \\log n)$'], ['Worst case of quick sort?', '$O(n^2)$ — e.g. already sorted input with first-element pivot.']],
  'shortest-paths-mst': [['Shortest paths with negative edges?', 'Bellman-Ford, $O(VE)$.'], ['When is the MST unique?', 'When all edge weights are distinct (sufficient condition).']],
  'finite-automata': [['Worst-case DFA states from an $n$-state NFA?', '$2^n$']],
  'cfg-pda': [['Are CFLs closed under intersection?', 'No — only intersection with a regular language.']],
  'turing-machines': [["Rice's theorem?", 'Any non-trivial property of the language of a TM is undecidable.']],
  'parsing': [['Is every LL(1) grammar LR(1)?', 'Yes.']],
  'cpu-scheduling': [['Which algorithm minimises average waiting time?', 'SJF (non-preemptive) / SRTF (preemptive).']],
  'deadlocks': [['Four necessary conditions for deadlock?', 'Mutual exclusion, hold and wait, no preemption, circular wait.'], ['Min resources so $n$ processes needing $k$ each never deadlock?', '$n(k-1) + 1$']],
  'memory-management': [["Which replacement algorithms suffer Belady's anomaly?", 'FIFO (not LRU or Optimal).']],
  'normalization': [['BCNF condition?', 'For every non-trivial FD $X \\to A$, $X$ is a superkey.'], ['3NF condition?', '$X$ is a superkey or $A$ is a prime attribute.']],
  'transactions': [['Test for conflict serializability?', 'Precedence graph is acyclic.']],
  'sliding-window': [['Max window for Selective Repeat with $k$-bit sequence numbers?', '$2^{k-1}$']],
  'ip-addressing': [['Usable hosts in a /n subnet?', '$2^{32-n} - 2$']],
  'tcp-udp': [['TCP reaction to a timeout?', 'ssthresh = cwnd/2, cwnd = 1 MSS, slow start again.']],
};

export const activities = [
  { kind: 'match', topic: 'deadlocks', title: 'Deadlock vocabulary', content: { pairs: [
    ['Mutual exclusion', 'A resource can be held by only one process at a time'],
    ['Hold and wait', 'A process holds resources while requesting more'],
    ['No preemption', 'Resources cannot be forcibly taken away'],
    ['Circular wait', 'A closed chain of processes, each waiting on the next'],
    ["Banker's algorithm", 'Deadlock avoidance using safe-state checks'],
  ] } },
  { kind: 'match', topic: 'sorting-searching', title: 'Algorithms and their complexities', content: { pairs: [
    ['Merge sort', '$\\Theta(n \\log n)$ in every case'],
    ['Binary search', '$O(\\log n)$'],
    ['Bellman-Ford', '$O(VE)$'],
    ['Floyd-Warshall', '$O(V^3)$'],
    ['Build heap', '$O(n)$'],
  ] } },
  { kind: 'match', topic: 'normalization', title: 'Normal forms', content: { pairs: [
    ['1NF', 'All attribute values are atomic'],
    ['2NF', 'No partial dependency on a candidate key'],
    ['3NF', 'For every FD, LHS is a superkey or RHS is prime'],
    ['BCNF', 'For every non-trivial FD, LHS is a superkey'],
  ] } },
  { kind: 'fill_blank', topic: 'deadlocks', title: 'Deadlock essentials', content: { items: [
    { text: 'In the Banker\'s algorithm, Need = Max − ____.', answer: 'Allocation' },
    { text: 'A state is ____ if some ordering lets every process finish.', answer: 'safe' },
    { text: 'Ordering resources globally breaks the ____ wait condition.', answer: 'circular' },
  ] } },
  { kind: 'fill_blank', topic: 'cache-memory', title: 'Cache formulas', content: { items: [
    { text: 'In a fully associative cache the number of index bits is ____.', answer: '0' },
    { text: 'A cache with associativity 1 is called ____-mapped.', answer: 'direct' },
    { text: 'Offset bits = log2 of the ____ size.', answer: 'block' },
  ] } },
  { kind: 'fill_blank', topic: 'ip-addressing', title: 'Networking numbers', content: { items: [
    { text: 'IPv4 fragment offsets are measured in units of ____ bytes.', answer: '8' },
    { text: 'A /24 subnet has ____ usable host addresses.', answer: '254' },
    { text: 'Go-Back-N with 3-bit sequence numbers allows a window of at most ____.', answer: '7' },
  ] } },
  { kind: 'formula', topic: 'pipelining', title: 'Pipeline timing', content: { items: [
    { prompt: 'Time to run $n$ instructions on a $k$-stage pipeline (cycle $\\tau$), no stalls', options: ['$(k + n - 1)\\tau$', '$nk\\tau$', '$(n - k + 1)\\tau$', '$(k + n)\\tau$'], answer: 0 },
  ] } },
  { kind: 'formula', topic: 'random-variables', title: 'Distribution formulas', content: { items: [
    { prompt: 'Variance of a Uniform($a, b$) random variable', options: ['$(b-a)/2$', '$(b-a)^2/12$', '$(b-a)^2/4$', '$(a+b)/2$'], answer: 1 },
    { prompt: 'Variance of an Exponential($\\lambda$) random variable', options: ['$1/\\lambda$', '$\\lambda$', '$1/\\lambda^2$', '$\\lambda^2$'], answer: 2 },
    { prompt: 'Mean of a Geometric($p$) random variable (trials until first success)', options: ['$p$', '$1/p$', '$(1-p)/p$', '$1/(1-p)$'], answer: 1 },
  ] } },
  { kind: 'formula', topic: 'sliding-window', title: 'Data link formulas', content: { items: [
    { prompt: 'Stop-and-wait efficiency, $a = T_p / T_t$', options: ['$1/(1+a)$', '$1/(1+2a)$', '$2a/(1+2a)$', '$1/2a$'], answer: 1 },
    { prompt: 'Maximum Selective Repeat window with $k$-bit sequence numbers', options: ['$2^k$', '$2^k - 1$', '$2^{k-1}$', '$k$'], answer: 2 },
  ] } },
];

export const achievements = [
  ['first_100_questions', 'Century', 'Solve 100 different questions', 'target', 1],
  ['streak_7', 'Week Warrior', 'Study 7 days in a row', 'flame', 2],
  ['first_mock', 'First Battle', 'Complete your first mock test', 'swords', 3],
  ['accuracy_90', 'Sharpshooter', '90% accuracy across your last 50 answers', 'crosshair', 4],
  ['ten_topics', 'Topic Tamer', 'Complete 10 topics', 'book-open-check', 5],
  ['weekly_winner', 'Weekly Champion', 'Top the weekly mock leaderboard', 'crown', 6],
];
