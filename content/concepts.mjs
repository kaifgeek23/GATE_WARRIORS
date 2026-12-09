// Original explanatory notes written for GATE Warriors (not copied from any book).
// Keyed by topic slug. kind: explanation | definition | property | example | formula | observation | summary

export const concepts = {
  'matrices-determinants': [
    { kind: 'definition', title: 'Rank of a matrix', body: `The **rank** of a matrix $A$ is the maximum number of linearly independent rows (equivalently, columns).\n\nPractical method: reduce $A$ to row-echelon form; the rank is the number of non-zero rows.\n\n- $\\text{rank}(A) \\le \\min(m, n)$ for an $m \\times n$ matrix.\n- A square $n \\times n$ matrix is invertible iff $\\text{rank}(A) = n$ iff $\\det A \\ne 0$.` },
    { kind: 'property', title: 'Consistency of $Ax = b$', body: `Let $[A|b]$ be the augmented matrix and $n$ the number of unknowns.\n\n| Condition | Solutions |\n|---|---|\n| $\\text{rank}(A) \\ne \\text{rank}([A|b])$ | none (inconsistent) |\n| $\\text{rank}(A) = \\text{rank}([A|b]) = n$ | unique |\n| $\\text{rank}(A) = \\text{rank}([A|b]) < n$ | infinitely many |\n\nFor a homogeneous system $Ax = 0$ the number of free variables is $n - \\text{rank}(A)$.` },
    { kind: 'formula', title: 'Determinant facts', body: `- $\\det(AB) = \\det A \\cdot \\det B$\n- $\\det(A^T) = \\det A$\n- $\\det(kA) = k^n \\det A$ for $n \\times n$ $A$\n- $\\det(A^{-1}) = 1/\\det A$\n- Swapping two rows flips the sign; adding a multiple of one row to another leaves it unchanged.\n- Triangular matrix: determinant = product of diagonal entries.` },
  ],
  'eigenvalues': [
    { kind: 'explanation', title: 'What eigenvalues mean', body: `A non-zero vector $x$ is an **eigenvector** of $A$ if $Ax = \\lambda x$; $\\lambda$ is the corresponding **eigenvalue**. The eigenvalues are roots of the characteristic equation $\\det(A - \\lambda I) = 0$.\n\nGeometrically, $A$ only stretches (or flips) its eigenvectors, never rotates them.` },
    { kind: 'property', title: 'Properties you will use in almost every question', body: `For an $n \\times n$ matrix with eigenvalues $\\lambda_1, \\dots, \\lambda_n$:\n\n- $\\sum \\lambda_i = \\text{trace}(A)$, $\\prod \\lambda_i = \\det A$\n- Eigenvalues of $A^k$ are $\\lambda_i^k$; of $A^{-1}$ are $1/\\lambda_i$; of $A + cI$ are $\\lambda_i + c$\n- Triangular matrix: eigenvalues are the diagonal entries\n- Real symmetric matrix: all eigenvalues are real; eigenvectors of distinct eigenvalues are orthogonal\n- $A$ is singular iff $0$ is an eigenvalue` },
  ],
  'probability': [
    { kind: 'formula', title: 'Core rules', body: `- $P(A \\cup B) = P(A) + P(B) - P(A \\cap B)$\n- Conditional: $P(A \\mid B) = \\dfrac{P(A \\cap B)}{P(B)}$\n- Independence: $P(A \\cap B) = P(A)P(B)$\n- Total probability: $P(A) = \\sum_i P(A \\mid B_i)P(B_i)$\n- **Bayes:** $P(B_j \\mid A) = \\dfrac{P(A \\mid B_j)P(B_j)}{\\sum_i P(A \\mid B_i)P(B_i)}$` },
    { kind: 'observation', title: 'Common traps', body: `- *Mutually exclusive* is not *independent*: two exclusive events with non-zero probability are always dependent.\n- "At least one" questions are usually easiest via the complement: $1 - P(\\text{none})$.\n- Read whether sampling is **with** or **without** replacement.` },
  ],
  'random-variables': [
    { kind: 'formula', title: 'Standard distributions', body: `| Distribution | Mean | Variance |\n|---|---|---|\n| Bernoulli($p$) | $p$ | $p(1-p)$ |\n| Binomial($n,p$) | $np$ | $np(1-p)$ |\n| Poisson($\\lambda$) | $\\lambda$ | $\\lambda$ |\n| Geometric($p$) (trials to 1st success) | $1/p$ | $(1-p)/p^2$ |\n| Uniform($a,b$) | $(a+b)/2$ | $(b-a)^2/12$ |\n| Exponential($\\lambda$) | $1/\\lambda$ | $1/\\lambda^2$ |\n\n$\\text{Var}(X) = E[X^2] - (E[X])^2$, and $E$ is linear even for dependent variables.` },
  ],
  'propositional-logic': [
    { kind: 'formula', title: 'Equivalences worth memorising', body: `- $p \\to q \\equiv \\neg p \\lor q \\equiv \\neg q \\to \\neg p$ (contrapositive)\n- $p \\leftrightarrow q \\equiv (p \\to q) \\land (q \\to p)$\n- De Morgan: $\\neg(p \\land q) \\equiv \\neg p \\lor \\neg q$\n- $p \\to (q \\to r) \\equiv (p \\land q) \\to r$\n\nThe converse $q \\to p$ and inverse $\\neg p \\to \\neg q$ are **not** equivalent to $p \\to q$.` },
    { kind: 'definition', title: 'Tautology, contradiction, satisfiable', body: `- **Tautology:** true under every assignment.\n- **Contradiction:** false under every assignment.\n- **Satisfiable:** true under at least one assignment.\n\n$F$ is valid iff $\\neg F$ is unsatisfiable — the basis of proof by contradiction.` },
  ],
  'sets-relations-functions': [
    { kind: 'definition', title: 'Properties of relations', body: `For a relation $R$ on set $A$:\n\n- **Reflexive:** $(a,a) \\in R$ for all $a$\n- **Symmetric:** $(a,b) \\in R \\Rightarrow (b,a) \\in R$\n- **Antisymmetric:** $(a,b),(b,a) \\in R \\Rightarrow a = b$\n- **Transitive:** $(a,b),(b,c) \\in R \\Rightarrow (a,c) \\in R$\n\nEquivalence relation = reflexive + symmetric + transitive. Partial order = reflexive + antisymmetric + transitive.` },
    { kind: 'formula', title: 'Counting relations on an $n$-element set', body: `- All relations: $2^{n^2}$\n- Reflexive: $2^{n^2 - n}$\n- Symmetric: $2^{n(n+1)/2}$\n- Antisymmetric: $2^n \\cdot 3^{n(n-1)/2}$\n- Reflexive and symmetric: $2^{n(n-1)/2}$` },
  ],
  'counting': [
    { kind: 'formula', title: 'Counting toolkit', body: `- Arrangements of $n$ distinct objects: $n!$; choosing $r$: $\\binom{n}{r}$\n- Non-negative integer solutions of $x_1 + \\dots + x_k = n$: $\\binom{n+k-1}{k-1}$\n- Derangements: $D_n = n!\\sum_{i=0}^{n} \\frac{(-1)^i}{i!}$, $D_n = (n-1)(D_{n-1} + D_{n-2})$\n- Catalan numbers $C_n = \\frac{1}{n+1}\\binom{2n}{n}$: number of binary trees with $n$ nodes, balanced parenthesisations, etc.` },
  ],
  'graph-theory': [
    { kind: 'property', title: 'Facts that settle many MCQs', body: `- Handshaking lemma: $\\sum \\deg(v) = 2|E|$, so the number of odd-degree vertices is even.\n- A tree with $n$ vertices has $n-1$ edges.\n- Connected planar graph: $V - E + F = 2$; simple planar with $V \\ge 3$ has $E \\le 3V - 6$.\n- Euler circuit exists iff connected and every vertex has even degree.\n- Chromatic number of a bipartite graph with at least one edge is 2; $\\chi(K_n) = n$.` },
  ],
  'boolean-algebra': [
    { kind: 'explanation', title: 'K-map minimisation', body: `Group adjacent 1-cells in rectangles whose sizes are powers of two (1, 2, 4, 8...). Bigger groups eliminate more variables; each group of $2^k$ cells removes $k$ variables.\n\n- Corners and edges wrap around.\n- Don't-care cells (X) may be included only if they help make a group bigger.\n- An **essential prime implicant** covers at least one minterm that no other prime implicant covers.` },
  ],
  'number-representation': [
    { kind: 'property', title: "Two's complement", body: `With $n$ bits the range is $-2^{n-1}$ to $2^{n-1} - 1$.\n\nNegate: invert all bits and add 1.\n\n**Overflow** in addition happens only when both operands have the same sign and the result's sign differs (equivalently, carry into MSB $\\ne$ carry out of MSB).` },
  ],
  'pipelining': [
    { kind: 'formula', title: 'Pipeline performance', body: `For a $k$-stage pipeline executing $n$ instructions with no stalls:\n\n$$T_{pipe} = (k + n - 1)\\,\\tau$$\n\nwhere $\\tau$ = max stage delay (+ latch delay). Speedup over a non-pipelined machine is $\\dfrac{n\\, T_{non\\text{-}pipe}}{(k+n-1)\\tau}$, approaching $k$ as $n \\to \\infty$ when stages are balanced.\n\nWith stalls: $\\text{CPI}_{pipe} = 1 + \\text{stall cycles per instruction}$.` },
    { kind: 'definition', title: 'Hazards', body: `- **Structural:** two instructions need the same hardware unit in the same cycle.\n- **Data:** RAW (true dependence), WAR and WAW (name dependences, matter in out-of-order pipelines).\n- **Control:** the next instruction depends on a branch outcome.\n\nOperand forwarding removes most RAW stalls, except a load followed immediately by a use (load-use hazard).` },
  ],
  'cache-memory': [
    { kind: 'formula', title: 'Address breakdown', body: `For a cache of size $C$, block size $B$, associativity $k$, and $P$-bit physical address:\n\n- Offset bits $= \\log_2 B$\n- Number of sets $= C / (B \\cdot k)$, index bits $= \\log_2(\\text{sets})$\n- Tag bits $= P - \\text{index} - \\text{offset}$\n\nDirect-mapped: $k = 1$. Fully associative: one set, so index bits $= 0$.` },
    { kind: 'formula', title: 'Effective access time', body: `Hierarchical (look in cache, then memory): $T = h\\,t_c + (1-h)(t_c + t_m)$\n\nSimultaneous access: $T = h\\,t_c + (1-h)\\,t_m$\n\nRead the question carefully to see which model is intended.` },
  ],
  'c-programming': [
    { kind: 'observation', title: 'Pointers & parameter passing', body: `C passes **everything by value**. Passing a pointer lets the callee change the pointee, not the caller's pointer variable itself.\n\n\`\`\`c\nvoid f(int *p) { p = NULL; }   // caller's pointer unchanged\nvoid g(int *p) { *p = 5; }     // caller's integer changed\n\`\`\`\n\n\`static\` local variables keep their value between calls and are initialised once.` },
  ],
  'stacks-queues': [
    { kind: 'explanation', title: 'Expression evaluation with a stack', body: `**Postfix evaluation:** scan left to right; push operands; on an operator pop two operands (right operand first), apply, push result.\n\n**Infix → postfix:** output operands directly; push operators, but first pop operators of higher (or equal, for left-associative) precedence. \`(\` is pushed, \`)\` pops until \`(\`.\n\nExponent \`^\` is right-associative, so equal-precedence \`^\` is not popped.` },
  ],
  'trees-bst': [
    { kind: 'property', title: 'Binary tree counts', body: `- Max nodes at level $i$ (root = 0): $2^i$; max nodes in height $h$: $2^{h+1} - 1$\n- In any binary tree, leaves = (nodes with two children) + 1\n- Number of distinct BSTs (unlabelled binary trees) with $n$ keys: Catalan $C_n$\n- Inorder traversal of a BST is sorted.\n- Preorder + inorder (or postorder + inorder) uniquely determine a binary tree; preorder + postorder do not in general.` },
  ],
  'heaps': [
    { kind: 'property', title: 'Heap operations', body: `Array representation (1-indexed): children of $i$ are $2i$ and $2i+1$, parent is $\\lfloor i/2 \\rfloor$.\n\n| Operation | Time |\n|---|---|\n| Find min/max | $O(1)$ |\n| Insert / delete root | $O(\\log n)$ |\n| Build heap (bottom-up) | $O(n)$ |\n\nLeaves occupy positions $\\lfloor n/2 \\rfloor + 1$ to $n$.` },
  ],
  'asymptotic-analysis': [
    { kind: 'formula', title: 'Master theorem', body: `For $T(n) = aT(n/b) + f(n)$ with $a \\ge 1, b > 1$, compare $f(n)$ with $n^{\\log_b a}$:\n\n1. $f(n) = O(n^{\\log_b a - \\epsilon})$ → $T(n) = \\Theta(n^{\\log_b a})$\n2. $f(n) = \\Theta(n^{\\log_b a}\\log^k n)$ → $T(n) = \\Theta(n^{\\log_b a}\\log^{k+1} n)$\n3. $f(n) = \\Omega(n^{\\log_b a + \\epsilon})$ and regularity holds → $T(n) = \\Theta(f(n))$` },
  ],
  'sorting-searching': [
    { kind: 'summary', title: 'Sorting at a glance', body: `| Algorithm | Best | Average | Worst | Stable | In-place |\n|---|---|---|---|---|---|\n| Insertion | $n$ | $n^2$ | $n^2$ | yes | yes |\n| Selection | $n^2$ | $n^2$ | $n^2$ | no | yes |\n| Merge | $n\\log n$ | $n\\log n$ | $n\\log n$ | yes | no |\n| Quick | $n\\log n$ | $n\\log n$ | $n^2$ | no | yes |\n| Heap | $n\\log n$ | $n\\log n$ | $n\\log n$ | no | yes |\n\nAny comparison sort needs $\\Omega(n \\log n)$ comparisons in the worst case.` },
  ],
  'dynamic-programming': [
    { kind: 'explanation', title: 'When DP applies', body: `DP fits when a problem has **optimal substructure** (an optimal solution contains optimal solutions to subproblems) and **overlapping subproblems** (the same subproblem recurs).\n\nRecipe: define the state, write the recurrence, fix base cases, choose a fill order, then read off the answer.\n\nLCS: $L[i][j] = L[i-1][j-1] + 1$ if $x_i = y_j$, else $\\max(L[i-1][j], L[i][j-1])$ — $O(mn)$ time.` },
  ],
  'shortest-paths-mst': [
    { kind: 'summary', title: 'Which algorithm when', body: `| Problem | Algorithm | Time |\n|---|---|---|\n| SSSP, non-negative weights | Dijkstra (binary heap) | $O((V+E)\\log V)$ |\n| SSSP, negative edges | Bellman-Ford | $O(VE)$ |\n| SSSP on a DAG | Topological order relaxation | $O(V+E)$ |\n| All pairs | Floyd-Warshall | $O(V^3)$ |\n| MST | Kruskal $O(E\\log E)$, Prim $O(E\\log V)$ | |\n\nIf all edge weights are distinct, the MST is unique.` },
  ],
  'finite-automata': [
    { kind: 'property', title: 'Regular language facts', body: `- DFA, NFA, $\\epsilon$-NFA and regular expressions are equally powerful.\n- Subset construction: an NFA with $n$ states may need up to $2^n$ DFA states.\n- Regular languages are closed under union, intersection, complement, concatenation, star, reversal, homomorphism.\n- Every finite language is regular.\n- $\\{a^n b^n\\}$ is **not** regular (pumping lemma).` },
  ],
  'cfg-pda': [
    { kind: 'property', title: 'CFL closure properties', body: `CFLs are closed under union, concatenation, Kleene star, reversal, homomorphism, and intersection **with a regular language**.\n\nThey are **not** closed under intersection or complement. DCFLs are closed under complement but not under union.\n\n$\\{a^n b^n c^n\\}$ is not context-free.` },
  ],
  'turing-machines': [
    { kind: 'summary', title: 'Decidability map', body: `- **Decidable (recursive):** membership for CFGs, emptiness for CFGs, equivalence of DFAs.\n- **RE but undecidable:** halting problem, $\\{\\langle M, w\\rangle : M \\text{ accepts } w\\}$.\n- **Not RE:** complement of the halting problem.\n- Rice's theorem: every non-trivial property of the *language* of a TM is undecidable.\n- If $L$ and $\\bar L$ are both RE, then $L$ is recursive.` },
  ],
  'parsing': [
    { kind: 'summary', title: 'Parser power', body: `$LL(1) \\subset LALR(1) \\subset LR(1)$ and $LR(0) \\subset SLR(1) \\subset LALR(1)$.\n\n- A grammar with left recursion or common prefixes is not LL(1).\n- Every LL(1) grammar is LR(1).\n- An ambiguous grammar is neither LL(k) nor LR(k).\n- LALR has the same number of states as SLR/LR(0) but may introduce reduce-reduce conflicts that CLR lacks.` },
  ],
  'cpu-scheduling': [
    { kind: 'formula', title: 'Scheduling metrics', body: `- Turnaround time = Completion − Arrival\n- Waiting time = Turnaround − Burst\n- Response time = First run − Arrival\n\nSJF (non-preemptive) and SRTF (preemptive) minimise average waiting time. Round robin with a very large quantum behaves like FCFS.` },
  ],
  'synchronization': [
    { kind: 'definition', title: 'Critical-section requirements', body: `A correct solution must provide:\n\n1. **Mutual exclusion** — at most one process in the critical section.\n2. **Progress** — if none is inside, the choice of who enters next cannot be postponed indefinitely.\n3. **Bounded waiting** — a limit on how many times others can enter before a waiting process does.\n\nA counting semaphore initialised to $k$ admits $k$ processes; \`wait\` (P) decrements, \`signal\` (V) increments.` },
  ],
  'deadlocks': [
    { kind: 'definition', title: 'Coffman conditions', body: `Deadlock requires all four simultaneously:\n\n1. Mutual exclusion\n2. Hold and wait\n3. No preemption\n4. Circular wait\n\nPrevention breaks one condition; avoidance (Banker's algorithm) refuses requests that lead to an unsafe state; detection lets deadlock happen and then recovers.` },
    { kind: 'example', title: "Banker's algorithm in one table", body: `Need = Max − Allocation. Repeatedly find a process whose Need $\\le$ Available, let it finish, then add its Allocation to Available. If every process can finish this way, the state is **safe** and the order you found is a safe sequence.\n\nMinimum resources to guarantee no deadlock when $n$ processes each need at most $k$ units of one resource type: $n(k-1) + 1$.` },
  ],
  'memory-management': [
    { kind: 'formula', title: 'Paging arithmetic', body: `- Pages $= 2^{\\text{virtual address bits}} / \\text{page size}$\n- Page table size $=$ pages $\\times$ PTE size\n- EAT with TLB (hit ratio $h$, TLB time $t$, memory $m$, single-level): $h(t+m) + (1-h)(t + 2m)$\n\nBelady's anomaly can occur with FIFO, never with LRU or Optimal (stack algorithms).` },
  ],
  'normalization': [
    { kind: 'explanation', title: 'Finding candidate keys', body: `1. Compute the closure $X^+$ of attribute sets using the FDs.\n2. Attributes never on the right side of any FD must be in every key.\n3. Start from that core and add attributes until the closure covers the whole relation; keep only minimal sets.\n\n**Prime attributes** are those that belong to some candidate key.` },
    { kind: 'summary', title: 'Normal forms', body: `- **2NF:** no partial dependency of a non-prime attribute on part of a candidate key.\n- **3NF:** for every FD $X \\to A$, either $X$ is a superkey or $A$ is prime.\n- **BCNF:** for every non-trivial FD $X \\to A$, $X$ is a superkey.\n\nA 3NF decomposition that is lossless and dependency-preserving always exists; for BCNF dependency preservation is not guaranteed.` },
  ],
  'transactions': [
    { kind: 'explanation', title: 'Conflict serializability', body: `Two operations conflict if they belong to different transactions, access the same item, and at least one is a write.\n\nBuild the **precedence graph**: edge $T_i \\to T_j$ if an operation of $T_i$ conflicts with and precedes one of $T_j$. The schedule is conflict-serializable iff the graph is acyclic; a topological order gives an equivalent serial schedule.\n\nStrict 2PL guarantees conflict-serializable and cascadeless (strict) schedules.` },
  ],
  'indexing': [
    { kind: 'formula', title: 'B+ tree order', body: `For block size $B$, key size $K$, child pointer size $P$: an internal node with order $p$ (max children) satisfies $pP + (p-1)K \\le B$.\n\nA leaf with order $q$ holding record pointers $P_r$ and one next-leaf pointer: $q(K + P_r) + P \\le B$.\n\nAll leaves of a B+ tree are at the same level and linked for range queries.` },
  ],
  'sliding-window': [
    { kind: 'formula', title: 'Efficiency & window size', body: `Let $a = T_p / T_t$ (propagation / transmission time).\n\n- Stop-and-wait efficiency: $\\eta = \\dfrac{1}{1 + 2a}$\n- Window of $W$ frames: $\\eta = \\min\\left(1, \\dfrac{W}{1 + 2a}\\right)$\n- Sequence numbers with $k$ bits: GBN window $\\le 2^k - 1$, SR window $\\le 2^{k-1}$` },
  ],
  'ip-addressing': [
    { kind: 'explanation', title: 'Subnetting quickly', body: `For prefix $/n$: host bits $= 32 - n$, addresses per block $= 2^{32-n}$, usable hosts $= 2^{32-n} - 2$.\n\nNetwork address = IP AND mask. Broadcast = network address with all host bits set to 1.\n\nIPv4 fragmentation: fragment offsets are in units of 8 bytes, so every fragment except the last carries a payload that is a multiple of 8.` },
  ],
  'tcp-udp': [
    { kind: 'explanation', title: 'TCP congestion control', body: `- **Slow start:** cwnd doubles every RTT (grows by 1 MSS per ACK) until it reaches ssthresh.\n- **Congestion avoidance:** cwnd grows by 1 MSS per RTT.\n- **Timeout:** ssthresh = cwnd/2, cwnd = 1 MSS, back to slow start.\n- **3 duplicate ACKs (Reno):** ssthresh = cwnd/2, cwnd = ssthresh (fast recovery).` },
  ],
};
