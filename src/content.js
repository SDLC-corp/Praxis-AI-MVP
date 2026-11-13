// Curriculum content: a standards library (Common Core, NGSS, C3), the AI
// tutor's knowledge base and the auto-graded assessments with rubrics.
// Standards text is paraphrased for the demo.

export const SUBJECTS = ['Math', 'ELA', 'Science', 'Social Studies'];

// grades: [lo, hi] with K = 0
export const STANDARDS = [
  // Common Core Math
  { code: 'K.CC.A.1', framework: 'Common Core', subject: 'Math', grades: [0, 0], text: 'Count to 100 by ones and by tens.', keywords: ['counting', 'count', 'tens', 'numbers'] },
  { code: '1.OA.A.1', framework: 'Common Core', subject: 'Math', grades: [1, 1], text: 'Use addition and subtraction within 20 to solve word problems.', keywords: ['addition', 'subtraction', 'word problems', 'add', 'subtract'] },
  { code: '2.NBT.A.1', framework: 'Common Core', subject: 'Math', grades: [2, 2], text: 'Understand that the digits of a three-digit number represent hundreds, tens and ones.', keywords: ['place value', 'hundreds', 'tens', 'ones', 'digits'] },
  { code: '3.OA.A.1', framework: 'Common Core', subject: 'Math', grades: [3, 3], text: 'Interpret products of whole numbers as equal groups of objects.', keywords: ['multiplication', 'multiply', 'equal groups', 'arrays', 'times'] },
  { code: '3.NF.A.1', framework: 'Common Core', subject: 'Math', grades: [3, 3], text: 'Understand a fraction 1/b as one part when a whole is partitioned into b equal parts.', keywords: ['fractions', 'fraction', 'numerator', 'denominator', 'equal parts'] },
  { code: '4.NBT.B.5', framework: 'Common Core', subject: 'Math', grades: [4, 4], text: 'Multiply a whole number of up to four digits by a one-digit number using place value strategies.', keywords: ['multi-digit multiplication', 'multiplication', 'area model', 'place value'] },
  { code: '5.NF.A.1', framework: 'Common Core', subject: 'Math', grades: [5, 5], text: 'Add and subtract fractions with unlike denominators using equivalent fractions.', keywords: ['fractions', 'unlike denominators', 'equivalent fractions', 'common denominator'] },
  { code: '6.RP.A.1', framework: 'Common Core', subject: 'Math', grades: [6, 6], text: 'Understand the concept of a ratio and use ratio language to describe a relationship between two quantities.', keywords: ['ratio', 'ratios', 'rate', 'unit rate'] },
  { code: '6.EE.A.2', framework: 'Common Core', subject: 'Math', grades: [6, 6], text: 'Write, read and evaluate expressions in which letters stand for numbers.', keywords: ['expressions', 'variables', 'evaluate', 'algebraic expressions'] },
  { code: '7.RP.A.2', framework: 'Common Core', subject: 'Math', grades: [7, 7], text: 'Recognize and represent proportional relationships between quantities, including the constant of proportionality.', keywords: ['proportional relationships', 'proportion', 'proportional', 'constant of proportionality', 'unit rate', 'ratio'] },
  { code: '7.EE.B.4', framework: 'Common Core', subject: 'Math', grades: [7, 7], text: 'Use variables to represent quantities and construct simple equations and inequalities to solve problems.', keywords: ['equations', 'inequalities', 'variables', 'solve', 'two-step equations'] },
  { code: '8.EE.C.7', framework: 'Common Core', subject: 'Math', grades: [8, 8], text: 'Solve linear equations in one variable.', keywords: ['linear equations', 'solve', 'one variable', 'equations'] },
  { code: '8.F.A.1', framework: 'Common Core', subject: 'Math', grades: [8, 8], text: 'Understand that a function is a rule that assigns to each input exactly one output.', keywords: ['functions', 'function', 'input', 'output', 'slope'] },
  { code: 'HSA-REI.B.3', framework: 'Common Core', subject: 'Math', grades: [9, 10], text: 'Solve linear equations and inequalities in one variable, including equations with coefficients represented by letters.', keywords: ['linear equations', 'inequalities', 'algebra', 'solve'] },
  { code: 'HSF-IF.B.4', framework: 'Common Core', subject: 'Math', grades: [9, 12], text: 'Interpret key features of graphs and tables of functions in terms of the quantities they model.', keywords: ['functions', 'graphs', 'intercepts', 'slope', 'key features', 'quadratic'] },
  { code: 'HSG-SRT.C.8', framework: 'Common Core', subject: 'Math', grades: [10, 10], text: 'Use trigonometric ratios and the Pythagorean theorem to solve right triangles in applied problems.', keywords: ['trigonometry', 'pythagorean theorem', 'right triangles', 'sine', 'cosine', 'tangent'] },
  { code: 'HSF-TF.A.2', framework: 'Common Core', subject: 'Math', grades: [11, 12], text: 'Explain how the unit circle extends trigonometric functions to all real numbers.', keywords: ['unit circle', 'trigonometric functions', 'radians', 'trigonometry'] },
  // Common Core ELA
  { code: 'RL.3.2', framework: 'Common Core', subject: 'ELA', grades: [3, 3], text: 'Recount stories, including fables and folktales, and determine the central message or lesson.', keywords: ['central message', 'lesson', 'fables', 'recount', 'theme'] },
  { code: 'RL.1.3', framework: 'Common Core', subject: 'ELA', grades: [0, 2], text: 'Describe characters, settings and major events in a story using key details.', keywords: ['characters', 'setting', 'events', 'key details', 'story'] },
  { code: 'W.4.1', framework: 'Common Core', subject: 'ELA', grades: [4, 5], text: 'Write opinion pieces on topics or texts, supporting a point of view with reasons and information.', keywords: ['opinion writing', 'opinion', 'reasons', 'point of view'] },
  { code: 'RI.5.2', framework: 'Common Core', subject: 'ELA', grades: [5, 5], text: 'Determine two or more main ideas of a text and explain how they are supported by key details.', keywords: ['main idea', 'key details', 'informational text', 'summarize'] },
  { code: 'RL.7.2', framework: 'Common Core', subject: 'ELA', grades: [6, 8], text: 'Determine a theme or central idea of a text and analyze its development over the course of the text.', keywords: ['theme', 'central idea', 'analyze', 'development'] },
  { code: 'W.7.1', framework: 'Common Core', subject: 'ELA', grades: [6, 8], text: 'Write arguments to support claims with clear reasons and relevant evidence.', keywords: ['argument', 'claim', 'evidence', 'reasons', 'argumentative writing'] },
  { code: 'RL.9-10.2', framework: 'Common Core', subject: 'ELA', grades: [9, 10], text: 'Determine a theme of a text and analyze in detail its development, including how it emerges and is shaped by specific details.', keywords: ['theme', 'analysis', 'textual evidence', 'literary analysis'] },
  { code: 'W.9-10.1', framework: 'Common Core', subject: 'ELA', grades: [9, 10], text: 'Write arguments to support claims in an analysis of substantive topics, using valid reasoning and sufficient evidence.', keywords: ['argument', 'claim', 'counterclaim', 'evidence', 'reasoning', 'essay'] },
  { code: 'RI.11-12.6', framework: 'Common Core', subject: 'ELA', grades: [11, 12], text: 'Determine an author\'s point of view or purpose in a text in which the rhetoric is particularly effective.', keywords: ['rhetoric', 'point of view', 'purpose', 'author', 'persuasion'] },
  // NGSS
  { code: 'K-PS2-1', framework: 'NGSS', subject: 'Science', grades: [0, 1], text: 'Plan and conduct an investigation to compare the effects of different pushes and pulls on an object.', keywords: ['pushes', 'pulls', 'force', 'motion'] },
  { code: '3-LS3-1', framework: 'NGSS', subject: 'Science', grades: [2, 3], text: 'Analyze data to show that plants and animals have traits inherited from parents.', keywords: ['traits', 'inherited', 'parents', 'life cycles', 'plants', 'animals'] },
  { code: '5-PS1-1', framework: 'NGSS', subject: 'Science', grades: [4, 5], text: 'Develop a model to describe that matter is made of particles too small to be seen.', keywords: ['matter', 'particles', 'model', 'states of matter'] },
  { code: 'MS-LS1-6', framework: 'NGSS', subject: 'Science', grades: [6, 8], text: 'Construct a scientific explanation for the role of photosynthesis in the cycling of matter and flow of energy.', keywords: ['photosynthesis', 'energy', 'plants', 'matter', 'cells'] },
  { code: 'MS-PS1-2', framework: 'NGSS', subject: 'Science', grades: [6, 8], text: 'Analyze data on the properties of substances before and after they interact to determine if a chemical reaction occurred.', keywords: ['chemical reaction', 'chemical reactions', 'properties', 'substances'] },
  { code: 'MS-ESS3-5', framework: 'NGSS', subject: 'Science', grades: [6, 8], text: 'Ask questions to clarify evidence of the factors that have caused the rise in global temperatures.', keywords: ['climate', 'climate change', 'global temperatures', 'greenhouse'] },
  { code: 'HS-LS1-5', framework: 'NGSS', subject: 'Science', grades: [9, 10], text: 'Use a model to illustrate how photosynthesis transforms light energy into stored chemical energy.', keywords: ['photosynthesis', 'chemical energy', 'biology', 'cells'] },
  { code: 'HS-PS1-7', framework: 'NGSS', subject: 'Science', grades: [10, 11], text: 'Use mathematical representations to support the claim that atoms, and therefore mass, are conserved during a chemical reaction.', keywords: ['conservation of mass', 'chemical reaction', 'stoichiometry', 'atoms'] },
  { code: 'HS-PS2-1', framework: 'NGSS', subject: 'Science', grades: [11, 12], text: 'Analyze data to support the claim that Newton\'s second law describes the relationship among net force, mass and acceleration.', keywords: ['force', 'newton', 'acceleration', 'mass', 'physics', 'motion'] },
  { code: 'HS-ESS3-6', framework: 'NGSS', subject: 'Science', grades: [11, 12], text: 'Use a computational representation to illustrate relationships among Earth systems and how they are modified by human activity.', keywords: ['earth systems', 'human activity', 'environment', 'ecosystems', 'climate'] },
  // C3 Social Studies
  { code: 'D2.Civ.1.K-2', framework: 'C3', subject: 'Social Studies', grades: [0, 2], text: 'Describe roles and responsibilities of people in authority.', keywords: ['community', 'rules', 'authority', 'citizenship'] },
  { code: 'D2.Geo.2.3-5', framework: 'C3', subject: 'Social Studies', grades: [3, 5], text: 'Use maps to explain relationships between the locations of places and regions and their environmental characteristics.', keywords: ['maps', 'regions', 'geography', 'environment'] },
  { code: 'D2.Civ.1.6-8', framework: 'C3', subject: 'Social Studies', grades: [6, 8], text: 'Distinguish the powers and responsibilities of citizens, political parties, interest groups and the media.', keywords: ['government', 'citizens', 'branches of government', 'civics', 'constitution'] },
  { code: 'D2.His.10.9-12', framework: 'C3', subject: 'Social Studies', grades: [9, 10], text: 'Detect possible limitations in various kinds of historical evidence and differing secondary interpretations.', keywords: ['primary sources', 'historical evidence', 'history', 'sources', 'interpretation'] },
  { code: 'D2.Civ.4.9-12', framework: 'C3', subject: 'Social Studies', grades: [11, 11], text: 'Explain how the U.S. Constitution establishes a system of government that has powers, responsibilities and limits.', keywords: ['constitution', 'checks and balances', 'branches of government', 'government', 'separation of powers'] },
  { code: 'D2.Eco.1.9-12', framework: 'C3', subject: 'Social Studies', grades: [12, 12], text: 'Analyze how incentives influence choices that may result in policies with a range of costs and benefits.', keywords: ['supply and demand', 'incentives', 'economics', 'costs', 'benefits', 'markets'] },
];

STANDARDS.forEach((s) => { s.id = s.code; });

export const standardFits = (s, grade) => grade >= s.grades[0] && grade <= s.grades[1];

// ---------------------------------------------------------------------------
// AI tutor knowledge base. Each topic teaches the concept with a worked example
// that uses different numbers from any graded assessment.
export const TUTOR_TOPICS = [
  {
    id: 't-ratio', subject: 'Math', grades: [6, 8], title: 'Ratios, rates and proportional relationships',
    keywords: ['ratio', 'ratios', 'rate', 'unit rate', 'proportion', 'proportional', 'constant of proportionality', 'per', 'scale factor', 'recipe'],
    explain: 'A **ratio** compares two quantities. A **unit rate** tells you how much of one quantity there is for **1** of the other. Two quantities are **proportional** when their ratio stays the same, so y = kx, where k is the **constant of proportionality** (the unit rate).',
    steps: ['Write the two quantities as a ratio, e.g. miles : hours.', 'Divide to find the unit rate (how much for 1).', 'Check that every pair has the same ratio. If yes, the relationship is proportional.', 'Use the unit rate to scale up or down.'],
    example: 'A car travels 150 miles in 3 hours and 250 miles in 5 hours. 150 ÷ 3 = 50 and 250 ÷ 5 = 50, so the rate is constant (50 miles per hour) and distance = 50 × hours. The relationship is proportional.',
    check: 'Try this: 4 notebooks cost $6. What is the cost of 1 notebook? What would 10 cost?',
  },
  {
    id: 't-equations', subject: 'Math', grades: [6, 10], title: 'Solving linear equations',
    keywords: ['equation', 'equations', 'solve', 'variable', 'linear', 'isolate', 'two-step', 'inequality', 'inequalities', 'x'],
    explain: 'To solve a linear equation, **undo** operations in reverse order so the variable is alone. Whatever you do to one side, do to the other side to keep the equation balanced.',
    steps: ['Simplify each side (distribute, combine like terms).', 'Move variable terms to one side using addition or subtraction.', 'Undo multiplication or division last.', 'Check by substituting your answer back in.'],
    example: 'Solve 3x + 5 = 20. Subtract 5 from both sides: 3x = 15. Divide both sides by 3: x = 5. Check: 3(5) + 5 = 20 ✓.',
    check: 'Try this: solve 2x − 7 = 9 and check your answer.',
  },
  {
    id: 't-slope', subject: 'Math', grades: [8, 12], title: 'Slope and linear functions',
    keywords: ['slope', 'rise', 'run', 'linear function', 'y-intercept', 'intercept', 'graph', 'function', 'y = mx + b', 'mx'],
    explain: '**Slope** measures steepness: rise over run, or (change in y) ÷ (change in x). In y = mx + b, **m** is the slope and **b** is the y-intercept, where the line crosses the y-axis.',
    steps: ['Pick two points on the line.', 'Subtract the y-values (rise) and the x-values (run) in the same order.', 'Divide rise by run.', 'Use one point to find b if you need the full equation.'],
    example: 'Through (1, 4) and (3, 10): slope = (10 − 4) ÷ (3 − 1) = 6 ÷ 2 = 3. Then 4 = 3(1) + b gives b = 1, so y = 3x + 1.',
    check: 'Try this: find the slope through (2, 5) and (6, 13).',
  },
  {
    id: 't-fractions', subject: 'Math', grades: [3, 6], title: 'Fractions',
    keywords: ['fraction', 'fractions', 'numerator', 'denominator', 'equivalent', 'common denominator', 'half', 'thirds', 'quarter'],
    explain: 'A fraction names equal parts of a whole. The **denominator** (bottom) says how many equal parts the whole is cut into; the **numerator** (top) says how many parts you have. To add fractions with different denominators, first rewrite them with a **common denominator**.',
    steps: ['Find a common denominator (a multiple of both denominators).', 'Rewrite each fraction as an equivalent fraction.', 'Add or subtract the numerators; keep the denominator.', 'Simplify if you can.'],
    example: '1/4 + 2/3: a common denominator is 12. 1/4 = 3/12 and 2/3 = 8/12, so 3/12 + 8/12 = 11/12.',
    check: 'Try this: 1/2 + 1/5 = ?',
  },
  {
    id: 't-pythag', subject: 'Math', grades: [8, 12], title: 'Pythagorean theorem and right-triangle trigonometry',
    keywords: ['pythagorean', 'hypotenuse', 'right triangle', 'sine', 'cosine', 'tangent', 'trig', 'trigonometry', 'sohcahtoa', 'triangle'],
    explain: 'In a right triangle, a² + b² = c², where c is the **hypotenuse** (the side across from the right angle). Trig ratios link angles to sides: sin = opposite/hypotenuse, cos = adjacent/hypotenuse, tan = opposite/adjacent (SOH-CAH-TOA).',
    steps: ['Label the sides relative to the angle you know or want.', 'Choose the formula that uses the two sides involved.', 'Substitute and solve.', 'Check that the hypotenuse is the longest side.'],
    example: 'Legs 6 and 8: c² = 36 + 64 = 100, so c = 10.',
    check: 'Try this: legs 5 and 12. How long is the hypotenuse?',
  },
  {
    id: 't-theme', subject: 'ELA', grades: [3, 12], title: 'Finding and analyzing theme',
    keywords: ['theme', 'central idea', 'central message', 'lesson', 'moral', 'message', 'story', 'novel', 'literary', 'analyze'],
    explain: 'A **theme** is the message about life or people that a story suggests. It is not a single word ("friendship") but a full idea ("true friendship means telling hard truths"). Writers develop theme through what characters **want**, what they **choose** and what **changes**.',
    steps: ['Notice the main character\'s biggest choice or change.', 'Ask: what does the story suggest about that choice?', 'Write the theme as a complete sentence that could apply to anyone.', 'Support it with two details from the text and explain how each shows the theme.'],
    example: 'In a story where a runner gives up first place to help a fallen rival, a theme could be: "Character is shown by what we give up, not only by what we win." Evidence: the runner stops before the finish line; the crowd remembers her, not the winner.',
    check: 'Try this: write one sentence that states a theme of a story you read this month.',
  },
  {
    id: 't-argument', subject: 'ELA', grades: [4, 12], title: 'Argument writing: claim, evidence, reasoning',
    keywords: ['argument', 'claim', 'evidence', 'reasoning', 'thesis', 'essay', 'counterclaim', 'persuasive', 'opinion', 'paragraph', 'cite'],
    explain: 'A strong argument has a **claim** (your position), **evidence** (facts, quotes or data) and **reasoning** that explains *how* the evidence proves the claim. Addressing a **counterclaim** makes it stronger.',
    steps: ['State a clear, debatable claim.', 'Choose evidence that directly supports it.', 'Explain the link with words like "this shows" or "because".', 'Name an opposing view and respond to it.'],
    example: 'Claim: schools should start later. Evidence: a sleep study found teens naturally fall asleep after 11 p.m. Reasoning: an 8:30 start lets students get the 8+ hours the study recommends, which supports focus in class.',
    check: 'Try this: write a claim about cell phones in class and one piece of evidence you would use.',
  },
  {
    id: 't-mainidea', subject: 'ELA', grades: [2, 8], title: 'Main idea and key details',
    keywords: ['main idea', 'key details', 'summary', 'summarize', 'details', 'paragraph', 'informational', 'nonfiction'],
    explain: 'The **main idea** is what a text is mostly about. **Key details** are the facts and examples that support it. A good summary states the main idea and the most important details in your own words.',
    steps: ['Read the title and first and last paragraphs.', 'Ask: what is the author mostly telling me?', 'Find 2–3 details that support that idea.', 'Say it in one sentence, in your own words.'],
    example: 'An article about honeybees describes pollination, honey production and colony collapse. Main idea: honeybees are important to people and are in danger.',
    check: 'Try this: pick a paragraph in your reading and write its main idea in under 15 words.',
  },
  {
    id: 't-photo', subject: 'Science', grades: [5, 10], title: 'Photosynthesis',
    keywords: ['photosynthesis', 'chlorophyll', 'chloroplast', 'glucose', 'sunlight', 'carbon dioxide', 'oxygen', 'plants', 'plant', 'energy'],
    explain: 'In **photosynthesis**, plants use light energy to turn **carbon dioxide** and **water** into **glucose** (stored chemical energy) and **oxygen**. It happens in **chloroplasts**, which contain the green pigment chlorophyll.',
    steps: ['Inputs: light, CO₂ (from air), H₂O (from roots).', 'Chlorophyll captures the light energy.', 'Outputs: glucose (food/energy storage) and O₂ (released).', 'Equation: 6CO₂ + 6H₂O + light → C₆H₁₂O₆ + 6O₂.'],
    example: 'A plant in a sealed jar with a lamp will raise the oxygen level in the jar over a day, because photosynthesis releases O₂.',
    check: 'Try this: what would happen to photosynthesis if a plant were kept in the dark? Why?',
  },
  {
    id: 't-reactions', subject: 'Science', grades: [5, 12], title: 'Chemical reactions and conservation of mass',
    keywords: ['chemical reaction', 'reaction', 'reactants', 'products', 'conservation of mass', 'atoms', 'molecules', 'balance', 'balanced', 'equation', 'physical change', 'chemical change'],
    explain: 'In a **chemical reaction**, atoms are rearranged to form new substances with new properties. Atoms are not created or destroyed, so total **mass is conserved**. Signs of a reaction include gas, color change, temperature change or a precipitate.',
    steps: ['List the reactants (starting substances) and products.', 'Count atoms of each element on both sides.', 'Add coefficients until both sides match.', 'Check that the mass of reactants equals the mass of products.'],
    example: '2H₂ + O₂ → 2H₂O: left side has 4 H and 2 O; right side has 4 H and 2 O. Balanced ✓.',
    check: 'Try this: is melting ice a chemical or physical change? Explain.',
  },
  {
    id: 't-force', subject: 'Science', grades: [0, 12], title: 'Forces, motion and Newton\'s laws',
    keywords: ['force', 'forces', 'newton', 'acceleration', 'mass', 'motion', 'push', 'pull', 'friction', 'gravity', 'inertia', 'velocity'],
    explain: 'A **force** is a push or pull. Newton\'s second law says **F = m × a**: a bigger net force gives more acceleration, and a bigger mass gives less acceleration for the same force.',
    steps: ['Identify all forces acting on the object.', 'Find the net force (add forces in the same direction, subtract opposing ones).', 'Use a = F ÷ m.', 'Include units: newtons (N), kilograms (kg), m/s².'],
    example: 'A 10 N net force on a 2 kg cart: a = 10 ÷ 2 = 5 m/s².',
    check: 'Try this: what net force accelerates a 4 kg box at 3 m/s²?',
  },
  {
    id: 't-cells', subject: 'Science', grades: [5, 10], title: 'Cells and cell structures',
    keywords: ['cell', 'cells', 'nucleus', 'mitochondria', 'membrane', 'organelle', 'organelles', 'cell wall', 'dna'],
    explain: 'Cells are the basic units of life. The **nucleus** holds DNA, **mitochondria** release energy from food, the **cell membrane** controls what enters and leaves, and plant cells also have a **cell wall** and **chloroplasts**.',
    steps: ['Name the structure.', 'State its job.', 'Connect the job to what the cell needs to survive.'],
    example: 'Muscle cells have many mitochondria because they need lots of energy to contract.',
    check: 'Try this: which structures would you find in a plant cell but not an animal cell?',
  },
  {
    id: 't-climate', subject: 'Science', grades: [5, 12], title: 'Climate and the greenhouse effect',
    keywords: ['climate', 'climate change', 'greenhouse', 'carbon', 'temperature', 'global warming', 'fossil fuels', 'emissions'],
    explain: 'Greenhouse gases like CO₂ and methane trap heat in the atmosphere. Burning fossil fuels adds CO₂, which strengthens the **greenhouse effect** and raises average global temperatures.',
    steps: ['Sunlight warms Earth\'s surface.', 'Earth radiates heat back toward space.', 'Greenhouse gases absorb and re-emit some of that heat.', 'More gas → more heat trapped → higher average temperature.'],
    example: 'Ice cores show CO₂ levels and temperature rising and falling together over hundreds of thousands of years.',
    check: 'Try this: name two human activities that add greenhouse gases.',
  },
  {
    id: 't-gov', subject: 'Social Studies', grades: [3, 12], title: 'Branches of government and checks and balances',
    keywords: ['government', 'branches', 'legislative', 'executive', 'judicial', 'congress', 'president', 'court', 'constitution', 'checks and balances', 'veto', 'separation of powers'],
    explain: 'The U.S. Constitution splits power into three branches: **legislative** (Congress makes laws), **executive** (the President enforces laws) and **judicial** (courts interpret laws). **Checks and balances** let each branch limit the others.',
    steps: ['Name the branch.', 'State its main power.', 'Give one way another branch can check it.'],
    example: 'Congress passes a bill; the President can veto it; Congress can override the veto with a two-thirds vote; the Supreme Court can rule the law unconstitutional.',
    check: 'Try this: how can the Senate check the President\'s power to appoint judges?',
  },
  {
    id: 't-econ', subject: 'Social Studies', grades: [6, 12], title: 'Supply, demand and incentives',
    keywords: ['supply', 'demand', 'price', 'prices', 'market', 'incentive', 'incentives', 'economics', 'scarcity', 'cost', 'equilibrium'],
    explain: 'When **demand** rises and supply stays the same, prices tend to rise. When **supply** rises and demand stays the same, prices tend to fall. **Incentives** (rewards or penalties) change people\'s choices.',
    steps: ['Decide whether supply or demand changed.', 'Decide which direction it moved.', 'Predict the effect on price and quantity.'],
    example: 'A frost destroys half the orange crop: supply falls, so orange juice prices rise.',
    check: 'Try this: what happens to concert ticket prices when a band becomes suddenly popular?',
  },
  {
    id: 't-sources', subject: 'Social Studies', grades: [5, 12], title: 'Primary and secondary sources',
    keywords: ['primary source', 'secondary source', 'sources', 'evidence', 'history', 'historian', 'bias', 'document', 'interpretation'],
    explain: 'A **primary source** was created at the time by someone involved (a letter, photo, diary). A **secondary source** interprets events later (a textbook, documentary). Historians compare sources and ask who made them, when and why, to judge **bias** and reliability.',
    steps: ['Identify who created the source and when.', 'Ask what purpose or point of view they had.', 'Compare it with another source.', 'Decide what it can and cannot prove.'],
    example: 'A soldier\'s 1863 letter home is a primary source about the Civil War; a 2010 history book about the same battle is secondary.',
    check: 'Try this: is a newspaper article written the day after an event primary or secondary? Why might it depend?',
  },
];

// ---------------------------------------------------------------------------
// Auto-graded assessments. Rubric criteria are either `number` (expected value
// with tolerance) or `concepts` (each concept is a list of acceptable phrases;
// the score is proportional to concepts covered).
export const ASSESSMENTS = [
  {
    id: 'AS-701', courseKey: 'Math-7', title: 'Proportional relationships check', standard: '7.RP.A.2', dueOffset: -1,
    questions: [
      {
        id: 'q1', points: 4,
        prompt: 'A recipe uses 3 cups of flour for every 2 cups of sugar. How many cups of flour are needed for 8 cups of sugar? Explain your reasoning.',
        rubric: [
          { id: 'r1', criterion: 'Correct answer (12 cups)', points: 2, type: 'number', value: 12, tolerance: 0 },
          { id: 'r2', criterion: 'Reasoning uses ratio / scale factor', points: 2, type: 'concepts', concepts: [['ratio', 'proportion', 'proportional', '3:2', '3 to 2', 'for every', 'unit rate', '1.5'], ['multiply', 'times', 'scale', 'x4', '×4', '4 times', 'by 4', 'quadruple', 'times 4', '* 4']] },
        ],
        modelAnswer: '12 cups. The ratio is 3 flour : 2 sugar. 8 cups of sugar is 4 times 2, so multiply 3 by 4 to get 12 cups of flour.',
      },
      {
        id: 'q2', points: 4,
        prompt: 'Jordan earns $45 for 3 hours of work and $75 for 5 hours. Is pay proportional to hours worked? Explain.',
        rubric: [
          { id: 'r1', criterion: 'States the relationship is proportional', points: 1, type: 'concepts', concepts: [['yes', 'is proportional', 'it is proportional', 'proportional because']] },
          { id: 'r2', criterion: 'Finds the unit rate ($15/hour)', points: 2, type: 'number', value: 15, tolerance: 0 },
          { id: 'r3', criterion: 'Explains constant rate / equal ratios', points: 1, type: 'concepts', concepts: [['same', 'constant', 'equal', 'both', 'each hour', 'every hour', 'does not change', "doesn't change"]] },
        ],
        modelAnswer: 'Yes. 45 ÷ 3 = 15 and 75 ÷ 5 = 15, so Jordan earns the same $15 per hour each time. The rate is constant, so pay is proportional to hours.',
      },
      {
        id: 'q3', points: 4,
        prompt: 'In the equation y = 2.5x, where x is pounds of apples and y is total cost in dollars, explain what 2.5 means.',
        rubric: [
          { id: 'r1', criterion: 'Identifies 2.5 as the constant of proportionality / unit rate', points: 2, type: 'concepts', concepts: [['constant of proportionality', 'unit rate', 'rate', 'constant', 'unit price', 'price per'], ['2.5', '$2.50', '2.50']] },
          { id: 'r2', criterion: 'Interprets it in context (cost per pound)', points: 2, type: 'concepts', concepts: [['per pound', 'each pound', 'every pound', 'one pound', '1 pound', 'a pound'], ['cost', 'costs', 'dollars', '$', 'price', 'pay']] },
        ],
        modelAnswer: '2.5 is the constant of proportionality (the unit rate). It means each pound of apples costs $2.50.',
      },
    ],
    responses: {
      q1: [
        ['strong', '12 cups. The ratio is 3 to 2 so 8 sugar is 4 times 2, multiply 3 by 4 and you get 12 cups of flour.'],
        ['strong', 'You need 12 cups because for every 2 cups sugar you use 3 flour. 8/2 = 4 so 3 x4 = 12'],
        ['strong', 'The unit rate is 1.5 cups flour per cup of sugar. 1.5 times 8 = 12 cups.'],
        ['partial', '12 cups of flour'],
        ['partial', 'I think 12 because the numbers go up'],
        ['partial', '11 cups because you multiply the ratio by 4 and get 11'],
        ['weak', '13 cups, add 5'],
        ['weak', 'flour is more than sugar so like 10'],
        ['blank', ''],
      ],
      q2: [
        ['strong', 'Yes it is proportional. 45/3 = 15 and 75/5 = 15 so he gets $15 every hour, the rate is the same.'],
        ['strong', 'Yes because the unit rate is 15 dollars per hour both times, constant rate.'],
        ['partial', 'Yes it is proportional because he works more and gets more money'],
        ['partial', 'He makes 15 an hour'],
        ['partial', 'no because 45 and 75 are different, but the rate is 15 each hour'],
        ['weak', 'No, because 75 is bigger'],
        ['weak', 'Maybe'],
        ['blank', ''],
      ],
      q3: [
        ['strong', '2.5 is the constant of proportionality, it means each pound of apples costs $2.50'],
        ['strong', 'It is the unit rate: you pay 2.50 dollars per pound.'],
        ['partial', 'It is the constant'],
        ['partial', 'apples cost 2.5 dollars'],
        ['partial', '2.5 is the rate for one pound'],
        ['weak', 'It is the slope thing'],
        ['weak', 'x times something'],
        ['blank', ''],
      ],
    },
  },
  {
    id: 'AS-1001', courseKey: 'ELA-10', title: 'Theme analysis short response', standard: 'RL.9-10.2', dueOffset: -2,
    questions: [
      {
        id: 'q1', points: 8, essay: true,
        prompt: 'In a short paragraph, state a theme of "The Lantern Keeper" (class reading) and support it with evidence from the text. Explain how your evidence develops the theme.',
        rubric: [
          { id: 'r1', criterion: 'Clear theme statement (a full idea, not one word)', points: 2, type: 'concepts', concepts: [['theme', 'message', 'the story shows', 'the author suggests', 'lesson', 'central idea'], ['that', 'is that', 'shows that', 'suggests that', 'teaches that']] },
          { id: 'r2', criterion: 'Uses textual evidence', points: 2, type: 'concepts', concepts: [['"', 'for example', 'for instance', 'in the text', 'when mara', 'the text says', 'quote', 'chapter', 'the author writes']] },
          { id: 'r3', criterion: 'Explains how evidence develops the theme', points: 2, type: 'concepts', concepts: [['this shows', 'this reveals', 'this suggests', 'because', 'which means', 'this proves', 'demonstrates', 'illustrates']] },
          { id: 'r4', criterion: 'Organized paragraph (40+ words, multiple sentences)', points: 2, type: 'length', minWords: 40, minSentences: 3 },
        ],
        modelAnswer: 'A theme of "The Lantern Keeper" is that responsibility means keeping promises even when no one is watching. For example, when Mara climbs the tower during the storm, the text says "no ship would ever know her name." This shows that she acts out of duty rather than for praise, which develops the theme that true responsibility is quiet and selfless.',
      },
    ],
    responses: {
      q1: [
        ['strong', 'A theme of "The Lantern Keeper" is that responsibility means keeping promises even when nobody notices. For example, when Mara climbs the tower in the storm the text says "no ship would ever know her name." This shows that she does her duty without wanting praise. Because she keeps the light burning, the author suggests that real responsibility is quiet.'],
        ['strong', 'The story shows that courage is doing what is right even when you are afraid. In chapter 3, Mara says "my hands shook but the lamp did not." This reveals that she is scared but still keeps going. The author uses the storm to illustrate that fear and bravery can exist at the same time, which develops the theme across the story.'],
        ['partial', 'The theme is responsibility. Mara takes care of the lighthouse and she does a good job. She goes up the stairs in the storm and lights the lamp and the ships are safe. I liked the story.'],
        ['partial', 'The author suggests that family is important. For example Mara misses her father a lot and thinks about him.'],
        ['partial', 'A message of the story is that you should not give up. This shows because Mara keeps going.'],
        ['weak', 'The story is about a lighthouse and a girl named Mara.'],
        ['weak', 'Theme: storms'],
        ['blank', ''],
      ],
    },
  },
];
