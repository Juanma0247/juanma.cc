export interface I18n {
  nav: {
    chat: string
    home: string
    projects: string
    scripts: string
    contact: string
    settings: string
    about: string
    brand: string
    accessibility: string
    tools: string
    games: string
    breadcrumb: string
  }
  sections: {
    tools: string
    games: string
    projects: string
    settings: string
    accessibility: string
    space: string
  }
  projectsIndex: {
    featured: string
  }
  tags: Record<string, string>
  cardTitles: Record<string, string>
  // Full page names for the navbar and the browser tab.
  pageNames: Record<string, string>
  // Dynamic text rendered by the interactive project/tool JS (public/js/lib).
  // Keyed by project; values may be strings or string arrays.
  pd: Record<string, Record<string, string | string[]>>
  projects: {
    tm: {
      loadMachineLabel: string
      browseLibrary: string
      library: string
      importTitle: string
      importJson: string
      guideTitle: string
      guideJson: string
      alphabetLabel: string
      initState: string
      maxSteps: string
      tableViewTitle: string
      table: string
      diagramViewTitle: string
      diagram: string
      tableHint: string
      clearTitle: string
      clear: string
      exportTitle: string
      exportBtn: string
      uploadTitle: string
      uploadBtn: string
      addStateTitle: string
      removeStateTitle: string
      diagramHint: string
      execution: string
      resetTitle: string
      reset: string
      stepBackTitle: string
      stepBack: string
      step: string
      play: string
      pause: string
      speed: string
      tape: string
      statusWaiting: string
      currentState: string
      reading: string
      headPos: string
      steps: string
      shortcuts: string
      shortcutsText: string
      history: string
      historyHint: string
      histStep: string
      histState: string
      histTapeWindow: string
      jsonGuideTitle: string
      jsonStructure: string
      jsonStructureDesc: string
      jsonFieldTitleDesc: string
      jsonFieldDescDesc: string
      jsonFieldAuthorDesc: string
      jsonFieldAlphabetDesc: string
      jsonFieldStatesDesc: string
      jsonFieldInitStateDesc: string
      jsonFieldTapeDesc: string
      jsonFieldTransDesc: string
      jsonTransFormat: string
      jsonTransDesc: string
      jsonTransLegend: string
      jsonNoteHalt: string
      jsonExample: string
      aiGenerator: string
      aiDesc: string
      aiTips: string
      descLabel: string
      descPlaceholder: string
      generatePrompt: string
      copyAndPaste: string
      copy: string
      machineLibrary: string
      back: string
      closeLibrary: string
      loadMachineBtn: string
      uploadMachine: string
      titleField: string
      titlePlaceholder: string
      authorField: string
      authorPlaceholder: string
      descriptionField: string
      descriptionPlaceholder: string
      uploadSubmit: string
    }
  }
  settings: {
    title: string
    closeLabel: string
    theme: {
      title: string
      desc: string
      system: string
      light: string
      dark: string
      custom: string
      colorPrimary: string
      colorText: string
      colorBg: string
      colorMuted: string
      previewLabel: string
      previewSection: string
      previewBody: string
      previewMuted: string
      previewNavHome: string
      previewNavAbout: string
      previewNavProjects: string
      previewBtn: string
      previewLink: string
      presetsLabel: string
      presets: {
        grayscale: string
        pastels: string
        warm: string
        vintage: string
        neon: string
      }
      cancel: string
      apply: string
      warnTextBg: string
      warnPrimaryBg: string
      warnTextPrimary: string
    }
    font: {
      title: string
      desc: string
      default: string
    }
    lang: {
      title: string
      desc: string
    }
    reopen: {
      title: string
      desc: string
      home: string
      last: string
    }
    page: {
      title: string
      desc: string
      signIn: string
      signOut: string
      signedInAs: string
      unauthorized: string
      defaultLanding: string
      saved: string
      errorSaving: string
    }
    account: {
      title: string
      desc: string
      prompt: string
      infoLabel: string
      signIn: string
      signOut: string
      saved: string
    }
    web: {
      active: string
    }
    reset: string
    resetHint: string
    storageNote: string
  }
  space: {
    chat: string
    title: string
    music: string
    library: string
    routine: string
    content: string
    intro: string
    settingsTitle: string
    web: {
      title: string
      desc: string
      theme: string
      font: string
      lang: string
      none: string
      apply: string
      remove: string
      active: string
    }
    kiosk: {
      title: string
      desc: string
      destination: string
      activate: string
      release: string
      active: string
    }
  }
  kiosk: {
    restricted: string
    remaining: string
    gotIt: string
  }
  collage: {
    sections: string
    projects: string
    tools: string
    games: string
    contact: string
    about: string
    a11y: string
    theme: string
    system: string
    light: string
    dark: string
    language: string
    animations: string
    more: string
    goSpace: string
  }
  home: {
    commentsTitle: string
    commentsLead: string
    commentsChat: string
    commentsChatText: string
    tagline: string
    galleryOpen: string
    galleryTitle: string
    photoAlt: string
    bio: string
    skillsTitle: string
    skillsView: string
    skillsDetail: string
    skillsSummary: string
    skillsEvidence: string
    skillsTools: string
    skillsLearning: string
    skillsPath: string
    builtTitle: string
    goToSite: string
    builtCard1Title: string
    builtCard1Desc: string
    builtCard2Title: string
    builtCard2Desc: string
    builtCard3Title: string
    builtCard3Desc: string
    builtCard4Title: string
    builtCard4Desc: string
    builtCard5Title: string
    builtCard5Desc: string
    builtCard6Title: string
    builtCard6Desc: string
    builtCard7Title: string
    builtCard7Desc: string
  }
  contact: {
    chatName: string
    chatDesc: string
    intro: string
    saveContact: string
  }
  a11y: {
    mainNav: string
    toggleMenu: string
    close: string
    previous: string
    next: string
    imageGallery: string
    goHome: string
    goBack: string
    goBrand: string
  }
  notFound: {
    message: string
    goHome: string
  }
  scripts: {
    intro1: string
    intro2: string
    intro3: string
    copy: string
  }
  tools: {
    minecraft: {
      desc: string
      coordsLabel: string
      coordsHint: string
      coordsError: string
      overworldToNether: string
      netherToOverworld: string
    }
    stringTool: {
      desc: string
      order: string
      source: string
      find: string
      replace: string
      charBefore: string
      charAfter: string
      start: string
      end: string
      repeat: string
      parts: string
      numberError: string
      lengthError: string
      count: string
      countOne: string
      result: string
    }
  }
  games: {
    tictactoe: {
      lead: string
      boardLabel: string
      square: string
      modeLabel: string
      modePc: string
      modePvp: string
      difficultyLabel: string
      easy: string
      medium: string
      impossible: string
      markLabel: string
      startsLabel: string
      startsYou: string
      startsPc: string
      analysis: string
      newGame: string
      undo: string
      hint: string
      keys: string
      scoreTitle: string
      resetScore: string
      scoreYou: string
      scoreDraws: string
      scorePc: string
      scoreVsPc: string
      scoreVsPerson: string
      yourTurn: string
      pcThinking: string
      turnOf: string
      youWin: string
      pcWins: string
      draw: string
      oWins: string
      xWins: string
      noteDraw: string
      noteLoss: string
      noteWinEasy: string
      noteWinMedium: string
      evalWin: string
      evalDraw: string
      evalLoss: string
      evalWinInOne: string
      evalWinIn: string
      evalLossInOne: string
      evalLossIn: string
      evalLineWin: string
      evalLineDraw: string
      howTitle: string
      treeText: string
      minimaxTitle: string
      minimaxText: string
      formula: string
      formulaLegend: string
      minimaxWhy: string
      refineTitle: string
      refineDepth: string
      refineMemo: string
      refineTraps: string
      refineAnalysis: string
      levelsTitle: string
      levelEasy: string
      levelMedium: string
      levelImpossible: string
      strategyTitle: string
      strategyIntro: string
      numberingCaption: string
      forkTitle: string
      forkText: string
      forkCaption: string
      rulesTitle: string
      rule1: string
      rule2: string
      rule3: string
      rule4: string
      rule5: string
      rule6: string
      rule7: string
      rule8: string
      rulesNote: string
      firstTitle: string
      first1: string
      first2: string
      first3: string
      first4: string
      secondTitle: string
      second1: string
      second2: string
      second3: string
      trapText: string
      trapCaption: string
      winTitle: string
      winText: string
    }
    minesweeper: {
      lead: string
      boardLabel: string
      height: string
      width: string
      sizeError: string
      newGame: string
      ready: string
      won: string
      lost: string
      statTime: string
      statCleared: string
      statMines: string
      statScore: string
      note: string
      keys: string
      cell: string
      cellClosed: string
      cellFlag: string
      cellMine: string
      cellOpen: string
    }
    sudoku: {
      lead: string
      boardLabel: string
      difficultyLabel: string
      easy: string
      medium: string
      hard: string
      newGame: string
      notes: string
      erase: string
      undo: string
      hint: string
      time: string
      left: string
      start: string
      replaced: string
      fixed: string
      dupRow: string
      dupCol: string
      dupBox: string
      full: string
      solved: string
      hintBox: string
      hintRow: string
      hintCol: string
      hintCell: string
      hintDeep: string
      hintWrong: string
      note: string
      keys: string
      cell: string
      given: string
      empty: string
    }
  }
}

export const en: I18n = {
  nav: {
    chat: 'Private chat',
    home: 'Home',
    projects: 'Projects',
    scripts: 'Scripts',
    contact: 'Contact',
    settings: 'Settings',
    about: 'About me',
    brand: 'Brand',
    accessibility: 'Accessibility',
    tools: 'Tools',
    games: 'Games',
    breadcrumb: 'Breadcrumb',
  },
  sections: {
    tools: 'Tools',
    games: 'Games',
    projects: 'Projects',
    settings: 'Settings',
    accessibility: 'Accessibility',
    space: 'Space',
  },
  projectsIndex: {
    featured: 'Featured',
  },
  tags: {
    automatatheory: 'Automata Theory',
    computability: 'Computability',
    formallanguages: 'Formal Languages',
    enumeration: 'Enumeration',
    nonlinear: 'Nonlinear',
    dynamicalsystems: 'Dynamical Systems',
    phaseplane: 'Phase Plane',
    linearalgebra: 'Linear Algebra',
    matrices: 'Matrices',
    algorithms: 'Algorithms',
    datastructures: 'Data Structures',
    fractals: 'Fractals',
    geometry: 'Geometry',
    visualization: 'Visualization',
    statistics: 'Statistics',
    probability: 'Probability',
    distribution: 'Distribution',
    algebra: 'Algebra',
    polynomials: 'Polynomials',
    arithmetic: 'Arithmetic',
    numbertheory: 'Number Theory',
    audio: 'Audio',
    webapi: 'Web API',
    settheory: 'Set Theory',
    inequalities: 'Inequalities',
    realanalysis: 'Real Analysis',
    convexity: 'Convexity',
    cardinality: 'Cardinality',
    bijection: 'Bijection',
    topology: 'Topology',
    logic: 'Logic',
    discretemath: 'Discrete Math',
    cryptography: 'Cryptography',
    strategy: 'Strategy',
    boardgame: 'Board Game',
    '2players': '2 Players',
    puzzle: 'Puzzle',
    numbers: 'Numbers',
    minecraft: 'Minecraft',
    coordinates: 'Coordinates',
    gaming: 'Gaming',
    text: 'Text',
    utility: 'Utility',
    android: 'Android',
    automation: 'Automation',
    physics: 'Physics',
    mechanics: 'Mechanics',
    simulation: 'Simulation',
    networking: 'Networking',
  },
  pageNames: {
    'fisica-mecanica': 'Classical Mechanics',
    'nonlinear-systems': 'Nonlinear Systems',
    'linear-systems': 'Linear Systems',
    'distribution-functions': 'Distributions',
    'turing-machine': 'Turing Machine Lab',
    'recursive-concat': 'Recursive Concatenation',
    'sigma-star-enum': 'Σ* Enumeration',
    'regular-expressions': 'Regular Expressions',
    'cross-matrix': 'Cross Matrix',
    sorting: 'Sorting',
    fanctal: 'Fanctal',
    bernoulli: 'Bernoulli Inequality',
    ruffini: 'Ruffini',
    fractions: 'Fractions',
    voice: 'Voice',
    'cantor-pairing': 'Cantor Pairing',
    sets: 'Sets',
    'hill-cipher': 'Hill Cipher',
    'tic-tac-toe': 'Tic-Tac-Toe',
    minesweeper: 'Minesweeper',
    sudoku: 'Sudoku',
    'minecraft-coords': 'Minecraft Coordinates',
    'string-tool': 'Transform Text',
    autowifiunal: 'WiFi UNAL',
  },
  cardTitles: {
    'fisica-mecanica': 'Classical Mechanics',
    autowifiunal: 'WiFi UNAL',
    'nonlinear-systems': 'Nonlinear Systems',
    'linear-systems': 'Linear Systems',
    'turing-machine': 'Turing Machine',
    'recursive-concat': 'Concatenation',
    'sigma-star-enum': 'Enumerate Σ*',
    'regular-expressions': 'Regular Expressions',
    'cross-matrix': 'Cross Matrix',
    sorting: 'Sorting',
    fanctal: 'Fanctal',
    bernoulli: 'Bernoulli',
    'distribution-functions': 'Distributions',
    ruffini: 'Ruffini',
    fractions: 'Fractions',
    voice: 'Voice',
    'cantor-pairing': 'Cantor Pairing',
    sets: 'Sets',
    'hill-cipher': 'Hill Cipher',
    'tic-tac-toe': 'Tic-Tac-Toe',
    minesweeper: 'Minesweeper',
    sudoku: 'Sudoku',
    'minecraft-coords': 'Minecraft Coordinates',
    'string-tool': 'Transform Text',
  },
  pd: {
    nonlinearSystems: {
      introLead: 'Write two equations and watch how the system moves. A nonlinear system \\(\\dot x = f(x, y)\\), \\(\\dot y = g(x, y)\\) can almost never be solved with a formula, but it can be drawn. The page finds the equilibrium points in view, says what type each one is and draws the curves that organize the motion. It also tells you when that classification is certain and when it is not. It follows chapter 6 of <em>Nonlinear Dynamics and Chaos</em>, by Strogatz.',
      canvasHint: 'Click a fixed point to inspect it, click anywhere else to draw the trajectory through that point · drag to pan · scroll to zoom.',
      systemTitle: 'The system',
      systemHint: 'Write x and y freely: products such as x(3 - x), powers, sin, cos, exp, ln and sqrt are all accepted. Any other letter becomes a parameter with its own slider.',
      paramsTitle: 'Parameters',
      presetTitle: 'Examples from the chapter',
      displayTitle: 'What to draw',
      optParticles: 'Animated flow',
      optStreams: 'Trajectories',
      optNullclines: 'Nullclines',
      optManifolds: 'Manifolds',
      optBasins: 'Basins of attraction',
      optEnergy: 'Conserved quantity',
      optIndex: 'Index probe',
      optField: 'Vector field',
      optGrid: 'Grid',
      viewTitle: 'View',
      speedLabel: 'Speed',
      zoomIn: 'Zoom in',
      zoomOut: 'Zoom out',
      resetView: 'Reset view',
      clearOrbits: 'Clear drawn trajectories',
      fullscreenBtn: 'Full screen',
      fsTitle: 'Phase portrait',
      exitView: 'Exit view',
      legendTitle: 'Reading the picture',
      legendIn: 'Stable manifold of a saddle, and the eigendirections along which the flow comes in.',
      legendOut: 'Unstable manifold, and the eigendirections along which the flow leaves.',
      legendNullX: 'The nullcline \\(f = 0\\), where the motion is purely vertical.',
      legendNullY: 'The nullcline \\(g = 0\\), where the motion is purely horizontal.',
      legendStable: 'Solid dot: a Liapunov stable fixed point.',
      legendUnstable: 'Open dot: an unstable fixed point, the convention used throughout the book.',
      globalTitle: 'Structure of the system',
      globalIntro: 'Three questions about the whole system, not about a single equilibrium point. The first two help decide whether a center really is one when linearizing is not enough. The third uses index theory.',
      diagramTitle: 'Where the linearization falls',
      diagramIntro: 'The Jacobian of the selected fixed point is an ordinary 2×2 matrix, so it lands somewhere on the classification diagram of chapter 5, with the determinant \\(\\Delta\\) and the trace \\(\\tau\\) as axes. Everything inside an open region is robust: the nonlinear terms cannot change it. Everything sitting on one of the curves is borderline, and the marker lands there exactly when linearization stops being enough.',
      diagramCaption: 'Saddles, nodes and spirals fill open regions and survive a small perturbation; centers, stars, degenerate nodes and non-isolated fixed points live on the curves and do not.',
      stepsTitle: 'From the equations to the verdict',
      stepsIntro: 'The chain below is recomputed for the selected fixed point every time you touch an equation, a parameter or the view.',
      theoryTitle: 'The theory behind it',
      th1Title: '6.1 · Phase portraits',
      th1Text: 'The system attaches the velocity \\((\\dot x, \\dot y) = (f, g)\\) to every point of the plane, and a trajectory is a curve that follows those velocities. The phase portrait is the whole family of them at once, and what one wants from it is qualitative: where the fixed points are, what the flow does around them, and whether there are closed orbits. The nullclines \\(f = 0\\) and \\(g = 0\\) are the natural first sketch, because the fixed points are exactly where they cross.',
      th2Title: '6.2 · Existence and uniqueness',
      th2Text: 'If \\(f\\) and \\(g\\) have continuous partial derivatives, every initial condition has exactly one solution. The consequence is geometric and stronger than it looks: trajectories can never cross. Two of them meeting at a point would give that point two futures. In the plane this traps the flow so completely that a trajectory confined to a bounded region with no fixed point in it has nowhere to go but onto a closed orbit, which is where the Poincaré–Bendixson theorem of the next chapter begins.',
      th3Title: '6.3 · Linearization',
      th3Text: 'Put \\(x = x^* + u\\), \\(y = y^* + v\\) with \\(u\\) and \\(v\\) small. Taylor\'s theorem gives \\(\\dot u = f_x u + f_y v + O(u^2, uv, v^2)\\) and likewise for \\(\\dot v\\), so dropping the quadratic terms leaves the linear system \\(\\dot{\\mathbf u} = A\\mathbf u\\) with \\(A\\) the Jacobian evaluated at the fixed point. The classification of chapter 5 then applies unchanged, one matrix per fixed point.',
      th4Title: '6.3 · When it can be trusted',
      th4Text: 'A fixed point is hyperbolic when both eigenvalues have nonzero real part, and for those the Hartman–Grobman theorem says the nonlinear portrait near the point is a continuous deformation of the linear one: saddles stay saddles, nodes stay nodes, spirals stay spirals. Hyperbolic fixed points are structurally stable, so the answer survives small changes to the equations. The borderline cases are the rest: centers, stars, degenerate nodes and non-isolated fixed points, where arbitrarily small nonlinear terms can change the answer.',
      th5Title: '6.4 · Manifolds and basins',
      th5Text: 'A saddle has two special trajectories through it. The unstable manifold is the pair of curves leaving along the eigendirection with \\(\\lambda \\gt 0\\), and the stable manifold the pair arriving along the one with \\(\\lambda \\lt 0\\). In the rabbits-versus-sheep model of this section the stable manifold of the saddle is the border between the two basins of attraction, so which species wins depends on which side of that curve the initial numbers fall: the principle of competitive exclusion, drawn as a picture.',
      th6Title: '6.5 · Conservative systems',
      th6Text: 'A conserved quantity is a nonconstant function \\(E(x, y)\\) with \\(dE/dt = 0\\) on every trajectory, so the trajectories are the level curves of \\(E\\). A conservative system cannot have an attracting fixed point, since a whole neighbourhood would have to share one value of \\(E\\). Better still, if a fixed point of a conservative system is a local minimum or maximum of \\(E\\), and the linearization calls it a center, then it really is a center. The level curve through a saddle is its separatrix, and a loop that leaves a saddle and returns to the same one is a homoclinic orbit.',
      th7Title: '6.6 · Reversible systems',
      th7Text: 'Mechanical systems without friction do not care about the direction of time: sending \\(t \\to -t\\) and \\(y \\to -y\\) leaves \\(\\ddot x = F(x)\\) unchanged. Any system with that symmetry is called reversible, and its portrait is mirror-symmetric about the \\(x\\) axis. That alone forces a predicted center to be a true center, since the reflected image of an inward spiral would have to be an outward one. It is a weaker hypothesis than conservation and catches systems that no conserved quantity would.',
      th8Title: '6.7 · The pendulum',
      th8Text: 'The pendulum \\(\\ddot\\theta + \\sin\\theta = 0\\) becomes \\(\\dot x = y\\), \\(\\dot y = -\\sin x\\), which is both conservative, with energy \\(E = \\tfrac12 y^2 - \\cos x\\), and reversible. Its centers at \\(x = 2k\\pi\\) are the hanging rest state and are genuine nonlinear centers; the saddles at \\(x = (2k+1)\\pi\\) are the inverted position. The separatrices joining consecutive saddles divide the librating swings from the whirling ones. Because \\(\\theta\\) and \\(\\theta + 2\\pi\\) are the same position, the true phase space is a cylinder, and adding damping turns every center into a stable spiral.',
      th9Title: '6.8 · Index theory',
      th9Text: 'Walk once counterclockwise around a closed curve \\(C\\) that passes through no fixed point and count the net number of turns the vector field makes: that integer is the index \\(I_C\\). It cannot change as \\(C\\) is deformed without crossing a fixed point, so it is a property of the fixed points enclosed, and it adds: the index of a curve is the sum of theirs. Saddles have index \\(-1\\), while nodes, spirals and centers all have \\(+1\\). The payoff is a negative result of real power: every closed orbit must enclose fixed points whose indices add up to \\(+1\\), so no closed orbit can surround a single saddle, or a region with no fixed point at all.',
      source: 'Following Steven H. Strogatz, <em>Nonlinear Dynamics and Chaos</em>, third edition, chapter 6: Phase Plane.',

      errorInvalid: 'Could not read the equations',
      presetPick: 'Choose an example…',
      preset_example611: 'Section 6.1: nullclines and one saddle',
      preset_example631: 'Section 6.3: linearizing three fixed points',
      preset_example632: 'Section 6.3: a center that is not one (slide a)',
      preset_rabbits: 'Section 6.4: rabbits versus sheep',
      preset_doubleWell: 'Section 6.5: the double-well oscillator',
      preset_homoclinic: 'Section 6.5: a homoclinic orbit',
      preset_reversible: 'Section 6.6: a reversible system',
      preset_pendulum: 'Section 6.7: the pendulum',
      preset_dampedPendulum: 'Section 6.7: the damped pendulum',
      preset_dipole: 'Section 6.8: the dipole, of index +2',
      preset_lotka: 'Lotka–Volterra: predator and prey',
      preset_montbrio: 'Montbrió–Pazó–Roxin: fold bifurcation in I (x = r, y = v)',
      preset_brusselator: 'Brusselator: Hopf bifurcation in B',

      nullclineX: 'ẋ = 0',
      nullclineY: 'ẏ = 0',
      noFixedPoints: 'No fixed points in this window',
      noFixedPointsNote: 'Pan or zoom out to look for them elsewhere.',
      summaryOne: '{n} fixed point in this window',
      summaryMany: '{n} fixed points in this window',
      verdict_robust: 'robust',
      verdict_typeOnly: 'borderline type',
      verdict_marginal: 'borderline',
      verdict_degenerate: 'no linear part',
      kindHigherOrder: 'Higher-order fixed point',

      stepSystem: 'Step 1 · The system',
      noteSystem: 'The pair \\((f, g)\\) is a vector field on the plane: it attaches a velocity to every point, and a trajectory is whatever curve follows those velocities.',
      stepFixedPoints: 'Step 2 · Nullclines and fixed points',
      noteFixedPoints: 'The curve \\(f = 0\\) carries purely vertical motion and \\(g = 0\\) purely horizontal motion; where the two nullclines cross, the velocity vanishes and the point is fixed.',
      stepJacobian: 'Step 3 · The Jacobian',
      noteJacobian: 'Write \\(x = x^* + u\\), \\(y = y^* + v\\) with \\(u, v\\) small. Taylor expanding \\(f\\) and \\(g\\) and dropping the quadratic terms leaves \\(\\dot{\\mathbf u} = A\\mathbf u\\): the linearized system.',
      stepEvaluate: 'Step 4 · Evaluate at the fixed point',
      noteEvaluate: 'Every fixed point gets its own matrix, so one system can mix saddles, nodes and spirals in the same picture.',
      stepEigen: 'Step 5 · Trace, determinant and eigenvalues',
      noteEigen: 'The discriminant is \\({disc} {sign} 0\\), so {case}.',
      stepEigenvectors: 'Step 5b · Eigendirections',
      noteEigenvectors: 'Near the fixed point the flow looks like the linear system: trajectories leave or arrive tangent to the slow eigendirection, the one with the smaller \\(|\\lambda|\\).',
      noteSaddleManifolds: 'At a saddle the two eigendirections are only the tangents at the point. Following the flow away from them draws the full stable and unstable manifolds, the curves that organize the whole portrait.',
      noteComplex: 'Complex eigenvalues mean rotation: there is no straight-line direction, and the trajectories wind around the fixed point with period \\(T = 2\\pi/\\omega\\) while their amplitude follows \\(e^{\\alpha t}\\).',
      noteDegenerateEigen: 'The linearization is degenerate here, so it has no pair of independent eigendirections to offer.',
      stepValidity: 'Step 6 · What the linearization guarantees',
      validRobust: 'The eigenvalues have nonzero real parts, so the fixed point is hyperbolic. By the Hartman–Grobman theorem the nonlinear portrait near it is a smooth deformation of the linear one: the verdict stands exactly as read, {kind}, and small changes to the equations cannot overturn it.',
      validTypeOnly: 'The eigenvalues are real and equal, which is a borderline case. Both have the same nonzero sign, so the stability is still decided, but the nonlinear terms may turn the verdict as read, {kind}, into an ordinary node or a spiral.',
      validMarginal: 'The linearization predicts this: {kind}. That is a borderline case, since the eigenvalues have zero real part, so arbitrarily small nonlinear terms could turn it into a slow spiral. Linearization alone cannot decide.',
      validZeroJacobian: 'Every entry of the Jacobian vanishes here, so the linearized system is \\(\\dot{\\mathbf u} = \\mathbf 0\\) and says nothing whatever about the flow. Only the nonlinear terms decide, and the index still measures them: no simple fixed point can have one other than \\(\\pm 1\\).',
      validConservative: 'The system is conservative, though, and a conserved quantity cannot decrease along a trajectory the way a spiral needs it to. By the theorem of section 6.5 this really is a nonlinear center.',
      validReversible: 'The system is reversible, though, and the symmetry maps the outward half of a would-be spiral onto the inward half. By the theorem of section 6.6 this really is a nonlinear center.',
      validUndecided: 'Neither of the two tests of this chapter applies here: the system is neither conservative nor reversible, so the question has to be settled by hand.',
      stepIndex: 'Step 7 · Index of the fixed point',
      indexNote_saddle: 'Walking once counterclockwise around a saddle, the vector field turns once the other way: every saddle has index \\(-1\\).',
      indexNote_plusOne: 'The field turns once with the curve, so the index is \\(+1\\). Nodes, spirals and centers all share this value, which is why the index sees stability but not type.',
      indexNote_other: 'The index counts how many net turns the field makes around the curve; a value other than \\(\\pm 1\\) marks a higher-order fixed point such as the dipole.',

      globalConservative: 'Conserved quantity',
      globalConservativeYes: 'The divergence vanishes, so the flow preserves area and there is a conserved quantity \\(E\\) with \\(f = \\partial E/\\partial y\\) and \\(g = -\\partial E/\\partial x\\). Switch on the level curves to see it: every trajectory rides along one of them, and no fixed point can attract.',
      globalConservativeNo: 'The divergence is not identically zero, so the flow does not preserve area and this test finds no conserved quantity.',
      globalReversible: 'Reversibility',
      globalReversibleYes: 'The system is unchanged when time and one coordinate are both reversed, so the portrait is symmetric about that axis and a predicted center is a true nonlinear center.',
      globalReversibleNo: 'Neither of the two reversing symmetries of section 6.6 leaves the system unchanged.',
      globalIndex: 'Index',
      globalIndexNote: 'The indices of the fixed points inside the window add up to {sum}, and the index measured directly on the border of the window is {border}. Any closed orbit must enclose fixed points whose indices add up to \\(+1\\).',
      symX: '\\((y, t) \\to (-y, -t)\\)',
      symY: '\\((x, t) \\to (-x, -t)\\)',
      yes: 'Yes',
      no: 'No',
    },
    linearSystems: {
      introLead: 'Write a 2×2 matrix and watch how it moves the points of the plane. The system is \\(\\dot{\\mathbf x} = A\\mathbf x\\), and two numbers decide its behavior: the trace and the determinant of \\(A\\). From them come the eigenvalues, which say whether the motion approaches, moves away or spins. Change the matrix and the drawing goes from saddle point to node, spiral or center. It follows chapter 5 of <em>Nonlinear Dynamics and Chaos</em>, by Strogatz.',
      canvasHint: 'Click anywhere to draw the trajectory through that point · drag to pan · scroll to zoom.',
      matrixTitle: 'Matrix A',
      matrixHint: 'Fractions (-1/8), decimals with either separator (-0.8 or -0,8), pi and e, powers, and functions such as sqrt or sin are all accepted.',
      paramsTitle: 'Parameters',
      paramsHint: 'Any letter typed into the matrix becomes a parameter with its own slider. The names pi and e are reserved for the constants.',
      presetTitle: 'Examples from the chapter',
      displayTitle: 'What to draw',
      optParticles: 'Animated flow',
      optStreams: 'Trajectories',
      optField: 'Vector field',
      optEigen: 'Eigendirections',
      optNullclines: 'Nullclines',
      optGrid: 'Grid',
      viewTitle: 'View',
      speedLabel: 'Speed',
      zoomIn: 'Zoom in',
      zoomOut: 'Zoom out',
      resetView: 'Reset view',
      clearOrbits: 'Clear drawn trajectories',
      fullscreenBtn: 'Full screen',
      fsTitle: 'Phase portrait',
      exitView: 'Exit view',
      legendTitle: 'Reading the picture',
      legendIn: 'Eigendirection with \\(\\lambda \\lt 0\\): the flow runs inward along it and the eigensolution decays.',
      legendOut: 'Eigendirection with \\(\\lambda \\gt 0\\): the flow runs outward and the eigensolution grows.',
      legendThird: 'Trajectories you click, nullclines, and any line made entirely of fixed points.',
      legendStable: 'Solid dot: a Liapunov stable fixed point.',
      legendUnstable: 'Open dot: an unstable fixed point. This is the convention used throughout the book.',
      diagramTitle: 'Classification diagram',
      diagramIntro: 'The type and stability of every fixed point fit on a single picture whose axes are the determinant \\(\\Delta\\) and the trace \\(\\tau\\). Saddles fill the half plane \\(\\Delta \\lt 0\\). For \\(\\Delta \\gt 0\\) the parabola \\(\\tau^2 - 4\\Delta = 0\\) separates nodes from spirals, and the sign of \\(\\tau\\) decides whether they attract or repel. The borderline cases live on the curves: centers on the positive \\(\\Delta\\) axis, stars and degenerate nodes on the parabola, and non-isolated fixed points on the \\(\\tau\\) axis.',
      diagramCaption: 'The marker shows where the matrix you typed falls. Saddles, nodes and spirals occupy whole regions, so they survive a small change in the matrix; everything else sits on a curve and does not.',
      stepsTitle: 'From the matrix to the portrait',
      stepsIntro: 'Every number drawn above comes from the following chain, recomputed each time you touch a parameter.',
      theoryTitle: 'The theory behind it',
      th1Title: 'The phase plane',
      th1Text: 'The system assigns the vector \\((\\dot x, \\dot y)\\) to every point \\((x, y)\\), which is a vector field on the plane. Picture a fluid flowing with that local velocity: drop a phase point anywhere and watch where the current carries it. Since \\(\\dot{\\mathbf x} = \\mathbf 0\\) exactly when \\(\\mathbf x = \\mathbf 0\\), the origin is a fixed point for every matrix, and the whole question is how the flow behaves around it.',
      th2Title: 'Straight-line solutions',
      th2Text: 'Look for trajectories of the special form \\(\\mathbf x(t) = e^{\\lambda t}\\mathbf v\\), which move along a fixed line through the origin with simple exponential growth or decay. Substituting into \\(\\dot{\\mathbf x} = A\\mathbf x\\) and cancelling \\(e^{\\lambda t}\\) leaves \\(A\\mathbf v = \\lambda\\mathbf v\\), so these eigensolutions exist exactly when \\(\\mathbf v\\) is an eigenvector of \\(A\\).',
      th3Title: 'Only two numbers matter',
      th3Text: 'Expanding \\(\\det(A - \\lambda I) = 0\\) gives \\(\\lambda^2 - \\tau\\lambda + \\Delta = 0\\) with \\(\\tau = \\operatorname{tr}(A)\\) and \\(\\Delta = \\det(A)\\), so \\(\\lambda_{1,2} = \\tfrac12\\left(\\tau \\pm \\sqrt{\\tau^2 - 4\\Delta}\\right)\\). The eigenvalues, and therefore the entire shape of the portrait, depend on nothing but the trace and the determinant.',
      th4Title: 'The general solution',
      th4Text: 'When the eigenvalues are distinct, the eigenvectors are linearly independent and span the plane, so any initial condition splits as \\(\\mathbf x_0 = c_1\\mathbf v_1 + c_2\\mathbf v_2\\) and the solution is \\(\\mathbf x(t) = c_1e^{\\lambda_1 t}\\mathbf v_1 + c_2e^{\\lambda_2 t}\\mathbf v_2\\). It solves the equation, it matches the initial condition, and by the existence and uniqueness theorem it is the only one that does.',
      th5Title: 'Saddles and nodes',
      th5Text: 'If \\(\\Delta \\lt 0\\) the eigenvalues are real with opposite signs and the origin is a saddle point: the eigenvector with \\(\\lambda \\gt 0\\) spans the unstable manifold, the one with \\(\\lambda \\lt 0\\) the stable manifold, and a typical trajectory approaches the unstable manifold as \\(t \\to \\infty\\). If both eigenvalues share a sign the point is a node, and trajectories leave the origin tangent to the slow eigendirection, the one with the smaller \\(|\\lambda|\\).',
      th6Title: 'Spirals and centers',
      th6Text: 'Complex eigenvalues \\(\\lambda = \\alpha \\pm i\\omega\\) appear when \\(\\tau^2 - 4\\Delta \\lt 0\\). Euler\'s formula turns the exponentials into \\(e^{\\alpha t}\\cos\\omega t\\) and \\(e^{\\alpha t}\\sin\\omega t\\), so the trajectories rotate with period \\(T = 2\\pi/\\omega\\) while their amplitude follows \\(e^{\\alpha t}\\). A negative \\(\\alpha\\) gives a stable spiral, a positive one an unstable spiral, and \\(\\alpha = 0\\) a center surrounded by closed orbits, the situation of the undamped harmonic oscillator.',
      th7Title: 'Repeated eigenvalues',
      th7Text: 'When \\(\\lambda_1 = \\lambda_2\\) there are two possibilities. If two independent eigenvectors survive, then \\(A\\) simply stretches every vector by the same factor, so \\(A = \\lambda I\\), every direction is an eigendirection and the point is a star node. If only one eigendirection remains, the point is a degenerate node: it is what you get by scissoring the two eigendirections of an ordinary node together, and it sits exactly on the borderline between a node and a spiral.',
      th8Title: 'The language of stability',
      th8Text: 'A fixed point is attracting when every nearby trajectory reaches it as \\(t \\to \\infty\\), and Liapunov stable when every nearby trajectory stays nearby for all time. Neither implies the other: a center is Liapunov stable but not attracting, which is called neutrally stable, while the flow \\(\\dot\\theta = 1 - \\cos\\theta\\) on the circle is attracting but not Liapunov stable. A point that is both is called stable, or asymptotically stable.',
      source: 'Following Steven H. Strogatz, <em>Nonlinear Dynamics and Chaos</em>, third edition, chapter 5: Linear Systems.',

      errorInvalid: 'Could not read the matrix',
      errorNotNumeric: 'The entries do not evaluate to numbers.',
      presetPick: 'Choose an example…',
      preset_example521: 'Example 5.2.1: saddle point',
      preset_harmonic: 'Harmonic oscillator: center',
      preset_damped: 'Damped oscillator: stable spiral',
      preset_uncoupled: 'Example 5.1.2: sweep the parameter a',
      preset_star: 'Star node',
      preset_degenerate: 'Degenerate node',
      preset_example526: 'Example 5.2.6: saddle point',
      preset_example527: 'Example 5.2.7: unstable node',
      preset_romeo: 'Romeo and Juliet (section 5.3)',
      preset_cautious: 'Example 5.3.1: two cautious lovers',
      preset_fixedLine: 'A whole line of fixed points',
      preset_rotation: 'Slowly decaying rotation',

      kind_saddle: 'Saddle point',
      kind_stableNode: 'Stable node',
      kind_unstableNode: 'Unstable node',
      kind_stableSpiral: 'Stable spiral',
      kind_unstableSpiral: 'Unstable spiral',
      kind_center: 'Center',
      kind_stableStar: 'Stable star node',
      kind_unstableStar: 'Unstable star node',
      kind_stableDegenerate: 'Stable degenerate node',
      kind_unstableDegenerate: 'Unstable degenerate node',
      kind_lineOfFixedPoints: 'Line of fixed points',
      kind_planeOfFixedPoints: 'Plane of fixed points',

      stability_stable: 'stable',
      stability_neutral: 'neutrally stable',
      stability_unstable: 'unstable',
      stabilityLong_stable: 'It is both attracting and Liapunov stable, so it is called stable, or asymptotically stable.',
      stabilityLong_neutral: 'It is Liapunov stable but not attracting: nearby trajectories stay nearby forever without ever reaching it, which is what neutrally stable means.',
      stabilityLong_unstable: 'It is neither attracting nor Liapunov stable, so it is unstable.',

      reason_saddle: 'Since \\(\\Delta = {det} \\lt 0\\), the eigenvalues are real with opposite signs and the origin is a {kind}. The eigendirection with the positive eigenvalue spans its unstable manifold and the one with the negative eigenvalue its stable manifold; a typical trajectory approaches the unstable manifold as \\(t \\to \\infty\\) and the stable manifold as \\(t \\to -\\infty\\).',
      reason_stableNode: 'With \\(\\Delta = {det} \\gt 0\\) and \\(\\tau^2 - 4\\Delta = {disc} \\gt 0\\) the eigenvalues are real and share a sign, and \\(\\tau = {tau} \\lt 0\\) makes both of them negative: the origin is a {kind}. Trajectories come in tangent to the slow eigendirection, the one with the smaller \\(|\\lambda|\\), and become parallel to the fast one in backwards time.',
      reason_unstableNode: 'With \\(\\Delta = {det} \\gt 0\\) and \\(\\tau^2 - 4\\Delta = {disc} \\gt 0\\) the eigenvalues are real and share a sign, and \\(\\tau = {tau} \\gt 0\\) makes both of them positive: the origin is a {kind}. It is the stable node with every arrow reversed, so trajectories leave tangent to the slow eigendirection.',
      reason_stableSpiral: 'Because \\(\\tau^2 - 4\\Delta = {disc} \\lt 0\\) the eigenvalues are a complex pair \\(\\alpha \\pm i\\omega\\), and \\(\\alpha = \\tau/2 \\lt 0\\): the oscillations decay and the origin is a {kind}. There is no straight-line trajectory, since no real eigenvector exists.',
      reason_unstableSpiral: 'Because \\(\\tau^2 - 4\\Delta = {disc} \\lt 0\\) the eigenvalues are a complex pair \\(\\alpha \\pm i\\omega\\), and \\(\\alpha = \\tau/2 \\gt 0\\): the oscillations grow and the origin is an {kind}.',
      reason_center: 'The eigenvalues are purely imaginary, since \\(\\tau = 0\\) and \\(\\Delta = {det} \\gt 0\\). Every solution is periodic with the same period \\(T = 2\\pi/\\omega\\), so the origin is a {kind} surrounded by closed orbits. Centers are borderline cases, but the most important ones: they turn up in every frictionless mechanical system.',
      reason_stableStar: 'The eigenvalues are equal and \\(A\\) is a multiple of the identity, so every vector is an eigenvector and every trajectory is a straight line through the origin: a {kind}.',
      reason_unstableStar: 'The eigenvalues are equal and \\(A\\) is a multiple of the identity, so every vector is an eigenvector and every trajectory is a straight line through the origin: an {kind}.',
      reason_stableDegenerate: 'The eigenvalues are equal, \\(\\tau^2 - 4\\Delta = 0\\), but only one eigendirection survives, so the origin is a {kind}. It lies exactly on the parabola that separates nodes from spirals: the trajectories try to wind around and never quite manage it.',
      reason_unstableDegenerate: 'The eigenvalues are equal, \\(\\tau^2 - 4\\Delta = 0\\), but only one eigendirection survives, so the origin is an {kind}. It lies exactly on the parabola that separates nodes from spirals: the trajectories try to wind around and never quite manage it.',
      reason_lineOfFixedPoints: 'With \\(\\Delta = 0\\) one eigenvalue vanishes, so the origin is not an isolated fixed point: its null eigendirection is an entire {kind}, and every trajectory runs along a parallel straight line towards or away from it.',
      reason_planeOfFixedPoints: 'Here \\(A = 0\\), so \\(\\dot{\\mathbf x} = \\mathbf 0\\) everywhere and the whole plane is a {kind}. Nothing moves.',

      rotationCcw: 'counterclockwise rotation',
      rotationCw: 'clockwise rotation',
      shearNote: 'shear flow',
      fixedPointsLine: 'fixed points',

      eigenvalues: 'Eigenvalues',
      realPart: 'Growth rate',
      frequency: 'Frequency and period',
      eigenspace: 'Eigenspace',
      generalizedVector: 'Generalized vector',
      role_slow: 'Slow eigendirection',
      role_fast: 'Fast eigendirection',
      role_stableManifold: 'Stable manifold',
      role_unstableManifold: 'Unstable manifold',
      role_eigendirection: 'Eigendirection',
      role_fixedLine: 'Line of fixed points',

      stepSystem: 'Step 1 · The system',
      stepTraceDet: 'Step 2 · Trace and determinant',
      stepCharEq: 'Step 3 · Characteristic equation',
      stepEigenvalues: 'Step 4 · Eigenvalues',
      stepEigenvectors: 'Step 5 · Eigenvectors',
      stepGeneralSolution: 'Step 6 · General solution',
      stepClassification: 'Step 7 · Classification',

      noteSystem: 'Because \\(\\dot{\\mathbf x} = \\mathbf 0\\) when \\(\\mathbf x = \\mathbf 0\\), the origin is a fixed point for every choice of \\(A\\).',
      noteTraceDet: 'The eigenvalues depend on nothing but these two numbers.',
      noteDiscriminant: 'The discriminant is \\(\\tau^2 - 4\\Delta = {disc} {sign} 0\\), so {case}.',
      noteEigenvectors: 'Each eigenvector spans a straight-line trajectory \\(\\mathbf x(t) = e^{\\lambda t}\\mathbf v\\): the motion stays on that line forever, growing if \\(\\lambda \\gt 0\\) and decaying if \\(\\lambda \\lt 0\\).',
      noteComplexEigen: 'With complex eigenvalues there is no real straight-line solution: Euler\'s formula turns \\(e^{(\\alpha \\pm i\\omega)t}\\) into \\(e^{\\alpha t}\\cos\\omega t\\) and \\(e^{\\alpha t}\\sin\\omega t\\), so the trajectories rotate while their amplitude follows \\(e^{\\alpha t}\\).',
      noteStar: 'Multiplication by \\(A\\) just stretches every vector by the same factor, so every direction is an eigendirection and all trajectories are straight lines through the origin: a star node.',
      noteDegenerate: 'The eigenspace is only one-dimensional, so a generalized eigenvector \\(\\mathbf w\\) is needed. The fixed point is a degenerate node, sitting exactly on the borderline between a node and a spiral.',
      noteNoEigenvectors: 'With \\(\\Delta = 0\\) one eigenvalue vanishes, and its eigendirection is a whole line of fixed points rather than a single trajectory.',
      noteGeneralSolution: 'Any initial condition \\(\\mathbf x_0\\) fixes \\(c_1\\) and \\(c_2\\); by the existence and uniqueness theorem this is the only solution.',

      case_realDistinct: 'the eigenvalues are real and distinct',
      case_complex: 'the eigenvalues form a complex conjugate pair',
      case_realRepeated: 'the eigenvalues are real and equal',

      regionSaddle: 'saddle points',
      regionUnstableNode: 'unstable nodes',
      regionUnstableSpiral: 'unstable spirals',
      regionCenter: 'centers',
      regionStableSpiral: 'stable spirals',
      regionStableNode: 'stable nodes',
    },
    regex: {
      intro: 'A regular expression describes a set of strings. Write one and see its structure and the strings it generates. Use * to repeat and u to choose between two options, as in <code>a*(b u c)</code>.',
      title: 'Regular Expressions',
      exprLabel: 'Regular Expression',
      resultLabel: 'Result:',
      alphabetFor: 'Alphabet for',
      customAlphabet: 'Custom alphabet:',
      writeExpr: 'Write a regular expression.',
      parseError: 'Error parsing the expression.',
      exprStructure: 'Expression structure:',
      generatedStrings: 'Generated strings:',
    },
    sets: {
      intro: 'Write two sets, or generate them at random, and choose an operation to see the result. You can also see them in a Venn diagram.',
      title: 'Sets',
      setA: 'Set A',
      setB: 'Set B',
      optRndmNum: '\\text{Rndm Num}',
      optRndmNumSet: '\\text{\\{Rndm Num\\}}',
      optRndmAlpha: '\\text{Rndm Alpha}',
      optRndmAlphaSet: '\\text{\\{Rndm Alpha\\}}',
      optVenn: '\\text{Venn Diagram}',
    },
    recursiveConcat: {
      title: 'Recursive Concatenation',
      sub: 'See how <b>α · β</b> is built one character at a time, peeling <b>β</b> down to the base case.',
      labelAlpha: 'String α (prefix)',
      labelBeta: 'String β (to concatenate)',
      keyPrefix: 'α · prefix',
      keyRemaining: 'γ · remaining',
      keyLast: 'last character',
      auto: 'Auto',
      pause: 'Pause',
      hintKeys: 'Move with the buttons, the ← → arrow keys, or the numbered steps.',
      prevStep: 'Previous step',
      nextStep: 'Next step',
      goToStep: 'Go to step',
      finalResult: 'Final result',
      baseCase: 'Base case',
      recursiveStep: 'Recursive step',
      resultLabel: 'result',
      descBase: 'Base case: β = λ, so α·β = α',
      descBaseReached: "γ = λ → base case reached: α·λ = α, then '{a}' is appended",
      descRecursive: "β = γ·'{a}' → recursive step: α·β = α·(γ{a}) = (α·γ){a}",
      descFull: 'Full concatenation: α·β = "{r}"',
      hintEnter: 'Enter α and β to see the recursive breakdown.',
      errOnlyLetters: 'Only letters and digits are allowed.',
    },
    sigmaStar: {
      intro: 'Every string over an alphabet can be numbered, with none left out. Write a number to see its string, or a string to see its number, with every step.',
      title: 'Enumeration of Σ*',
      alphabetLabel: 'Alphabet Σ (symbols separated by spaces)',
      hintDefineAlphabet: 'Define the alphabet Σ first.',
      hintEmptyAlphabet: 'The alphabet cannot be empty.',
      hintEnterN: 'a natural number n',
      hintEnterAlpha: 'a string α',
      enterWord: 'Enter',
      hintNonNeg: 'Enter a non-negative integer.',
      labelNumberN: 'Number n ∈ ℕ',
      labelStringAlpha: 'String α ∈ Σ*',
      enterToSeeNum: 'a number',
      enterToSeeStr: 'a string',
      enterToSeeSuffix: 'to see the process.',
      optN2S: 'ℕ → Σ*  (number to string)',
      optS2N: 'Σ* → ℕ  (string to number)',
      queryLabel: 'Number n ∈ ℕ',
      hBlock: 'Block',
      hRange: 'Index range',
      hFirst: 'First strings',
      sizeOne: '1 string',
      sizeMany: 'strings',
      lblResult: 'Result',
      lblInput: 'Input',
      lblError: 'Error',
      caseSigma1: 'Case |Σ| = 1',
      detailRepeated: 'The string is the only symbol repeated {n} times.',
      step1FindK: 'Step 1: find k(n)',
      step2PosBlock: 'Step 2: position within block',
      step3EmptyString: 'Step 3: empty string',
      detailEmptyLambda: 'The only string of length 0 is the empty string λ',
      step3Convert: 'Step 3: convert p={p} to base {q} with {k} digit{s}',
      step4ApplySigma: 'Step 4: apply σ',
      symbolNotInSigma: 'Symbol "{ch}" does not belong to alphabet Σ',
      caseSingle: 'With a single symbol, the index is simply the length.',
      step1Length: 'Step 1: length k',
      detailStringLength: 'The string has length {k}',
      step2EmptyString: 'Step 2: empty string',
      detailEmptyIdx0: 'The empty string always has index 0',
      blocksOfSigma: 'Blocks of Σ*',
      step2BlockStart: 'Step 2: block start s(k)',
      detailBlockStart: 'The block of strings of length {k} starts at index {sk}',
      step3LexPos: 'Step 3: lexicographic position p(α)',
      step4FinalIdx: 'Step 4: final index',
    },
    crossMatrix: {
      introText: 'Find the cheapest path across a terrain, where height is the cost. Choose the starting row: at each step you move one column and can go up or down one row. The highlighted path costs the least, and it is found with dynamic programming. Drag to rotate and use the wheel to zoom.',
      startLabel: 'Start:',
      startHint: 'Row the path starts from, on the left edge of the grid.',
      generate: 'Generate',
      presetFunctions: 'Preset functions',
      totalCost: 'Total cost:',
      errRangeFormat: 'Each range needs a lower bound smaller than its upper bound',
      errNoFunction: 'You must enter a function',
      errGenerating: 'Error generating matrix:',
      presetTurbulent: 'Turbulent',
      presetWaves: 'Waves',
      presetMountain: 'Mountain',
      presetRipples: 'Ripples',
      presetValley: 'Valley',
      presetSpiral: 'Spiral',
      presetParaboloid: 'Paraboloid',
      presetSaddle: 'Saddle',
      presetUndulating: 'Undulating',
      presetInclinedPlane: 'Inclined Plane',
      presetChess: 'Chess',
      presetSteps: 'Steps',
      presetMountainLc: 'mountain',
      presetMountainsRandom: 'Mountains with random peaks',
    },
    bernoulli: {
      lead: 'Bernoulli\'s inequality says that \\((1+x)^n \\ge 1+nx\\) when \\(x \\ge -1\\). This page shows a more general version: the 1 in the base becomes a number \\(y \\ge 1\\), and the exponent can be any real \\(z \\ge 1\\). That way it holds from \\(x \\ge -y\\). Move the parameters and compare the curve with its lower bound.',
      viewInequality: 'Inequality',
      viewProof: 'Proof',
      legendCurve: 'Curve \\((y+x)^z\\)',
      legendBound: 'Bound \\(y+xz\\)',
      legendGap: 'Gap',
      legendBad: 'Where it fails',
      legendAux: 'Auxiliary \\(f(t)=t^z-tz\\)',
      legendMin: 'Minimum \\(1-z\\)',
      legendYBound: 'Lower bound \\(y(1-z)\\)',
      legendMargin: 'Margin above the minimum',
      paramsTitle: 'Parameters',
      hintY: 'Translation of the base. The theorem needs \\(y \\ge 1\\).',
      hintZ: 'Real exponent. The theorem needs \\(z \\ge 1\\).',
      hintX: 'Point where both sides are compared.',
      hypOk: 'Hypotheses hold: the inequality is guaranteed.',
      hypFail: 'Hypotheses violated: the theorem needs y ≥ 1 and z ≥ 1, so the inequality may fail.',
      gapLabel: 'difference',
      verdictHolds: 'Difference ≥ 0: the inequality holds here.',
      verdictFails: 'Difference < 0: the inequality fails here.',
      presetGeneral: 'General',
      presetClassic: 'Classic',
      presetCounter: 'Counterexample',
      theoryTitle: 'The result',
      theoremTitle: 'Theorem (Bernoulli with translation and real exponent)',
      theoremText: 'For all \\(y, x, z \\in \\mathbb{R}\\) with \\(z \\ge 1\\), \\(y \\ge 1\\) and \\(x \\ge -y\\):',
      theoremEquality: 'Equality holds if and only if \\(x = 0\\) or \\(z = 1\\).',
      proofTitle: 'Proof',
      proofSetup: 'Put \\(t = x + y\\). The hypothesis \\(x \\ge -y\\) gives \\(t \\ge 0\\), and the statement becomes \\(t^z \\ge tz + y(1-z)\\), so it suffices to prove that \\(f(t) := t^z - tz \\ge y(1-z)\\).',
      step1Title: 'Step 1: the global minimum of \\(f\\)',
      step1Text: 'Differentiating, \\(f\'(t) = z(t^{z-1}-1)\\) and \\(f\'\'(t) = z(z-1)t^{z-2}\\). Since \\(z \\ge 1\\) and \\(t > 0\\), we get \\(f\'\' \\ge 0\\), so \\(f\\) is convex on \\((0,\\infty)\\). Its only critical point there is \\(t = 1\\), which convexity turns into a global minimum: \\(f(t) \\ge f(1) = 1-z\\). The bound extends to \\(t = 0\\) by continuity, since \\(f(0) = 0 \\ge 1-z\\).',
      step2Title: 'Step 2: comparison with \\(y(1-z)\\)',
      step2Text: 'Because \\(z \\ge 1\\) we have \\(1-z \\le 0\\), and because \\(y \\ge 1\\), multiplying by \\(y\\) only makes it smaller: \\(y(1-z) \\le 1-z\\). Chaining both steps gives \\(y(1-z) \\le 1-z \\le f(t)\\), which is exactly what was needed.',
      step3Title: 'The equality case',
      step3Text: 'Equality requires both steps to be tight at once. Step 1 is tight only at \\(t = 1\\), that is \\(x = 1-y\\); step 2 only when \\(y = 1\\) or \\(z = 1\\). If \\(z = 1\\) the statement collapses to the identity \\(y+x \\ge y+x\\). If \\(z > 1\\), the two conditions together force \\(y = 1\\) and hence \\(x = 0\\). So equality holds exactly when \\(x = 0\\) or \\(z = 1\\).',
      corollaryTitle: 'Corollary',
      corollaryText: 'Setting \\(y = 1\\) recovers the standard real-exponent form \\((1+x)^r \\ge 1+rx\\) for \\(r \\ge 1\\) and \\(x \\ge -1\\); restricting further to a natural exponent gives the classical inequality. Press <em>Classic</em> above to land on that case.',
      remarkTitle: 'Why \\(y \\ge 1\\) cannot be dropped',
      remarkText: 'If \\(0 < y < 1\\) and \\(z > 1\\), the comparison in step 2 reverses and the conclusion can fail. Take \\(y = \\tfrac{1}{2}\\), \\(z = 2\\), \\(x = 0\\): the left side is \\(\\tfrac{1}{4}\\) while the right side is \\(\\tfrac{1}{2}\\). Press <em>Counterexample</em> above and the failing region shows up in red.',
      compareTitle: 'Against earlier generalizations',
      compareIntro: 'Classical extensions to a real exponent keep the restriction \\(x \\ge -1\\). Tying the lower end of the domain to the translation parameter is what widens it to \\(x \\ge -y\\).',
      colResult: 'Result',
      colHyp: 'Hypotheses',
      colIneq: 'Inequality',
      row_classic: 'Classical Bernoulli',
      row_realExp: 'Standard real exponent',
      row_weierstrass: 'Weierstrass-Bernoulli',
      row_refined: 'Refined version',
      row_thisWork: 'This generalization',
      appsTitle: 'Where it is useful',
      app_analysis_title: 'Real analysis',
      app_analysis_text: 'Lower bounds for shifted power functions \\(t \\mapsto (y+t)^z\\), where \\(y\\) acts as a regularizer keeping the base positive across the whole domain.',
      app_probability_title: 'Probability',
      app_probability_text: 'Taking expectations gives \\(\\mathbb{E}[(y+X)^z] \\ge y + \\mu z\\) for a random variable with \\(X \\ge -y\\), a lower bound on the moments of shifted variables.',
      app_convex_title: 'Convex optimization',
      app_convex_text: 'The statement says the line \\(y+xz\\) is a global lower bound of \\((y+x)^z\\), a supporting-hyperplane property that first-order methods rely on.',
      app_finance_title: 'Compound interest',
      app_finance_text: 'Classically the inequality expresses that compound interest beats simple interest; here \\(y\\) reads as a variable initial capital or a scale factor.',
      paperTitle: 'Full write-up',
      paperText: 'The complete article, with the formal proof, the comparison against the literature and every figure, is available as a PDF.',
      paperView: 'Read the PDF',
      paperDownload: 'Download',
    },
    sorting: {
      intro: 'Choose an algorithm and watch how it sorts the bars. You can also hear it.',
      size: 'Size',
      delay: 'Delay',
      controls: 'Controls',
      hidePanel: 'Hide controls',
      showPanel: 'Show controls',
      chartLabel: 'Sorting animation',
      legendIdle: 'Value',
      legendActive: 'Comparing',
      legendMark: 'Pivot / marker',
      muteSound: 'Mute sound',
      unmuteSound: 'Turn on sound',
      scale: 'Scale',
      scaleMajor: 'Major',
      scaleMinor: 'Minor',
    },
    fanctal: {
      downloadSvg: 'Download SVG',
      areaCalc: 'Area calculation A(r, n, a)',
      depth: '\\(\\text{\\textbf{Depth}}\\)',
      generalFormula: 'General formula:',
      step1: 'Step 1: Substitute values n = {n}, a = {a}',
      step2: 'Step 2: Calculate',
      step3: 'Step 3: Calculate the bracket term',
      step4: 'Step 4: Calculate the final fraction',
      step5: 'Step 5: Calculate the total product',
      totalArea: 'Total area:',
      introLead: 'Divide a circle into equal parts, draw a smaller circle in some of them and repeat. That is a fanctal. Change how many parts there are and how many are used, and you go from open, branching figures to others that almost fill the space. Try it here, or read the summary below and download the code.',
      paramsTitle: 'Parameters',
      hintN: 'Number of angular sectors',
      hintA: 'Sectors selected to recurse',
      hintDepth: 'Explicit depth 1–7 (empty = automatic cutoff)',
      aboutBtn: 'About the fanctal',
      aboutTitle: 'About the fanctal',
      aboutConstruction: 'The original fanctal divides a disk of radius \\(R\\) into \\(6\\) congruent sectors and inscribes, in \\(3\\) alternating sectors, a tangent child disk; the construction repeats indefinitely inside each child.',
      resultAreaLabel: 'Main result',
      resultAreaText: 'The shaded area equals \\(\\pi R^2/4\\): proved by two independent methods. The perimeter added at each generation is invariant, \\(\\pi R + 6R\\), but the sum over all generations diverges.',
      generalizationLabel: 'Generalization',
      generalizationText: "The construction generalizes to a parametric family \\(f(r,n,a)\\): \\(n\\) angular sectors, of which \\(a\\) (preferably alternated) are selected to recurse, with scale ratio \\(k(n) = \\dfrac{\\sin(\\pi/n)}{1+\\sin(\\pi/n)}\\). Its closed-form area is \\(A(r,n,a) = \\pi r^2 \\cdot \\dfrac{a\\left(\\frac{1}{n} - k^2\\right)}{1 - ak^2}\\), valid for every admissible \\((n,a)\\); setting \\(n=6\\), \\(a=3\\) recovers exactly \\(\\pi R^2/4\\).",
      dimensionLabel: 'Fractal dimension',
      dimensionText: "The family's self-similar attractor has Hausdorff dimension \\(\\dim_H(K) = \\dfrac{\\log a}{-\\log k}\\), which equals exactly \\(1\\) when \\(ak=1\\), the same condition connected to the invariant perimeter of the original fanctal.",
      paperMeta: 'Yasser Díaz Arcila, Juan Manuel Díaz Gómez, and Elizabeth Solórzano Tovar.',
      paperStatus: 'A version restructured for peer review is in preparation for submission to Eco Matemático (Universidad Francisco de Paula Santander).',
      downloadPdf: 'Download PDF',
      licenseNote: 'It will be published under a CC BY 4.0 license.',
      codeTitle: 'Reproduce it yourself',
      codeIntro: 'This script (available in Python and in R) implements the same recursive construction described above and, in addition, reproduces the three independent methods the article uses to verify the area (by generations, by self-similarity, and by Monte Carlo), so you can regenerate every figure and every number in Table I independently.',
      codeShow: 'Show code',
      codeHide: 'Hide code',
      codeCopy: 'Copy',
      codeCopied: 'Copied!',
      codeDownload: 'Download',
      codeLangLabel: 'Script language',
      resultsTitle: 'Expected output',
      resultsIntro: 'The numerical verification reproduces the six (n, a) pairs from Table I of the article. Methods 1 and 2 are deterministic and match the figures shown exactly; Method 3 (Monte Carlo, N = 10⁶ points) is random and is only expected to match within its standard error.',
      resultsColM1: 'Method 1',
      resultsColM2: 'Method 2',
      resultsNote: "R's Monte Carlo uses a different random number generator from Python's fixed-seed PCG64, so it will not reproduce the same digits: it should only fall within statistical error, with |z| below 2, of the exact value.",
      animateBtn: 'Animation',
      animTitle: 'Animation',
      animExit: 'Exit view',
      animStart: 'Start',
      animStop: 'Stop',
      animHint: 'It runs through every valid pair (n, a) with 2 ≤ n ≤ 20 and 1 ≤ a ≤ n − 1, speeding up as n grows. Changing any parameter stops it and draws the values you typed.',
    },
    hillCipher: {
      alphabet: 'Alphabet',
      keyText: 'Key text',
      mode: 'What to do with the text',
      encrypt: 'Encrypt',
      decrypt: 'Decrypt',
      textToEncrypt: 'Text to encrypt',
      textToDecrypt: 'Text to decrypt',
      encryptedText: 'Encrypted text',
      decryptedText: 'Decrypted text',
      decryptThis: 'Decrypt this text',
      outside: 'Not in your alphabet, so left out: {symbols}',
      space: 'space',
      shortKey: 'The key needs at least 4 characters.',
      incomplete: 'The length of a text encrypted with this key is a multiple of {size}. This one is missing characters, so the end may come out wrong.',
      introduction: 'Introduction',
      instructions: 'Instructions',
      process: 'Process',
      introDesc: 'The Hill cipher hides a text using matrices. The mathematician Lester S. Hill published it in 1929. It splits the message into blocks and multiplies each one by a key matrix. To read it again, each block is multiplied by the inverse of that matrix. Today it is not secure, but it is a good way to learn how linear algebra is used in cryptography.',
      instrDesc: '1. Define your alphabet in the first field. Each symbol counts once, and the last one fills the end of the text if a block is incomplete.<br />2. Write a key text of at least 4 characters. The size of the matrix comes from the square root of its length.<br />3. Choose whether to encrypt or decrypt and write the text. The result appears on its own.<br />4. To decrypt, use the same alphabet and the same key the text was encrypted with.',
      charTable: 'Character table',
      cipherMatrix: 'Cipher matrix (MC)',
      messageMatrices: 'Message matrices',
      encryptedMatrices: 'Encrypted text matrices',
      mcMatrices: 'MC × Matrices',
      mcInverse: 'MC inverse',
      mcInvMatrices: 'MC⁻¹ × Matrices',
      moreBlocks: 'These are the first {shown} blocks of {total}. The rest are calculated the same way.',
      noInverse: 'No modular inverse',
      whyShared: 'The matrix of this key has no inverse modulo {size}, which is the number of symbols in your alphabet. To have one, its determinant ({det}) and {size} must not share any divisor other than 1, and both can be divided by {divisor}.',
      whyZero: 'The matrix of this key has no inverse because its determinant is 0.',
      whyNot: 'Without an inverse the encryption cannot continue, because nobody could decrypt the result: {a} and {b}, for example, would be encrypted the same way, and there would be no way to tell which one was the message.',
      suggestOne: 'Change a single character and it works:',
      suggestMany: 'Change {count} characters and it works:',
      useKey: 'Use this key',
      checkKey: 'Check that the alphabet and the key are the same ones the text was encrypted with.',
    },
    cantorPairing: {
      generate: 'Generate',
      pLabel: '\\(p\\) (\\(x\\) axis)',
      qLabel: '\\(q\\) (\\(y\\) axis)',
      presentation: 'Presentation',
      p1: "\\(f\\) represents Cantor's pairing function for a \\(\\mathbb{Q^{+}}\\) of the form \\(\\frac{p}{q}\\)",
      p3: 'Substituting \\(p\\) and \\(q\\) into \\(f\\) we get',
      para1: 'The pairing sequence starts at point \\((0,0)\\) and traverses all points on the Cartesian plane in a zigzag pattern until reaching the indicated coordinate.',
      para2: 'Note that to handle any value \\(p \\in \\mathbb{Z}\\), another function should be applied that maps to \\(2p\\) if \\(p\\geq 0\\), otherwise to \\(-2p - 1\\). This is applied to \\(p\\) since it can take the sign of the fraction.',
      para3: 'In set theory, this sequence is used to prove that \\(\\mathbb{Q}\\) has the same cardinality as \\(\\mathbb{N}\\).',
      resultLine: 'Therefore, the position for point {x} and {y} will be <a style="color: red">{n}.</a>',
    },
    voice: {
      intro: 'Record a short audio with your microphone and play it back. If you upload it, anyone who visits this page can hear it.',
      audioName: 'Audio name',
      startRecording: 'Start Recording',
      stopRecording: 'Stop Recording',
      uploadAudio: 'Upload Audio',
      savedAudio: 'Saved audio',
      play: 'Play',
      errListing: 'Error listing audios:',
      micDenied: 'Microphone denied:',
      error: 'Error:',
    },
    fractions: {
      intro: 'Write a decimal and get it as a fraction. If it repeats, put the repeating part between double dots: <code>12.45..45..</code> is 12.454545…',
    },
    ruffini: {
      intro: 'Ruffini’s rule divides a polynomial by x − a. Write the coefficients separated by spaces: the page looks for an integer root and shows the division.',
      coefficients: 'Coefficients',
      polynomial: 'Polynomial:',
      process: 'Process:',
      result: 'Result:',
    },
    distributions: {
      introLead: 'A probability distribution describes how likely each possible value of a random quantity is. Pick one below to graph it with adjustable parameters, or scroll down for the theory, history, and a practical use case behind each one.',
      paramsTitle: 'Parameters',
      evalLabel: 'Evaluate at',
      supportLabel: 'Support:',
      meanLabel: 'Mean:',
      varianceLabel: 'Variance:',
      theoryLabel: 'Theory',
      historyLabel: 'History',
      useCaseLabel: 'Practical use',
      referenceTitle: 'Distribution reference',
      jumpBtn: 'Try it in the grapher ↑',

      nameNormal: 'Normal',
      normalTheory: 'Models continuous quantities that arise as the sum of many small, independent effects: the Central Limit Theorem. Its bell shape comes from a negative quadratic in the exponent, symmetric and peaked at the mean μ; the spread σ stretches or compresses it while the area underneath always stays 1.',
      normalHistory: "First derived by Abraham de Moivre in 1733 as an approximation to the binomial distribution, decades before Gauss. Gauss used it in 1809 to justify least-squares fitting of astronomical data, and the name stuck to him anyway: a classic case of Stigler's Law of eponymy.",
      normalUseCase: 'Manufacturing control charts (Six Sigma): a machined part’s dimension is assumed normal around a target, and limits at μ±3σ flag defective units.',

      nameStudentt: "Student's t",
      studenttTheory: "Models the standardized sample mean when the population's standard deviation is unknown and estimated from a small sample. Because that estimate itself fluctuates, the tails are heavier than the normal's; as the degrees of freedom ν grow, the extra uncertainty shrinks and the curve converges to the standard normal.",
      studenttHistory: 'Derived in 1908 by William Sealy Gosset, a chemist at the Guinness brewery in Dublin, to draw sound conclusions from the small samples typical of brewery experiments. Guinness barred staff from publishing under their own name, so he signed the paper "Student"; Fisher later put the formula on rigorous footing in terms of degrees of freedom (1925).',
      studenttUseCase: 'The two-sample t-test: comparing the mean of a small clinical trial (say, 10 patients) against a baseline when the population variance is unknown.',

      nameChisquare: 'Chi-squared',
      chisquareTheory: 'Models the sum of k independent squared standard-normal variables, so it lives only on the positive numbers and is right-skewed. Small k gives a sharp peak near zero; as k grows the sum trends toward normal by the Central Limit Theorem, and the curve becomes more symmetric around its mean k.',
      chisquareHistory: 'Independently derived in 1876 by geodesist Friedrich Robert Helmert while studying measurement-error variance, then rediscovered and named by Karl Pearson in 1900 for his goodness-of-fit test, unaware of Helmert’s earlier work. English-language sources only credited Helmert’s priority decades later, by Pearson himself in 1931.',
      chisquareUseCase: "Pearson's goodness-of-fit test: checking whether a die is fair, or whether disease incidence is independent of blood type in a contingency table.",

      nameF: 'F (Snedecor)',
      fTheory: 'Models the ratio of two independent variance estimates, each a chi-squared variable divided by its own degrees of freedom, so it lives on the positive numbers and is right-skewed. d₁ shapes how peaked the curve is; d₂ mainly controls how heavy its right tail is.',
      fHistory: 'Ronald Fisher gave the mathematical form around 1922–1924, working with a transformed statistic rather than the ratio itself. George Snedecor tabulated the distribution directly as a ratio in his 1934 textbook and named it "F" in Fisher\'s honor. The two never worked on it jointly; a decade separates their contributions.',
      fUseCase: 'One-way ANOVA: comparing mean crop yields across several fertilizer treatments through the ratio of between-group to within-group variance.',

      nameBinomial: 'Binomial',
      binomialTheory: 'Counts the number of successes in n independent trials that each succeed with probability p: the sum of n Bernoulli(p) trials. Larger n spreads and smooths the distribution toward a normal shape; p controls its skew, symmetric at p=0.5 and lopsided as p approaches 0 or 1.',
      binomialHistory: "Jacob Bernoulli derived the binomial probabilities and proved an early law of large numbers for them in Ars Conjectandi, published posthumously in 1713, the same book behind the Bernoulli distribution below. Abraham de Moivre had related results shortly before, in 1711, though Bernoulli's treatment is the one credited with formulating the distribution.",
      binomialUseCase: 'Quality control: counting how many of 100 inspected units from a production batch are defective, when each unit independently fails with the same fixed probability.',

      nameBernoulli: 'Bernoulli',
      bernoulliTheory: 'The simplest possible distribution: a single trial with two outcomes, weight p on success (1) and 1−p on failure (0). With only two points in its support there’s no separate "spread" parameter; p alone fixes the whole shape.',
      bernoulliHistory: 'Named after Jacob Bernoulli (1655–1705), whose treatment of single- and repeated-trial probabilities in Ars Conjectandi (1713, published by his nephew after his death) is the distribution’s origin, the same source behind the Binomial above.',
      bernoulliUseCase: 'A/B testing: whether a single visitor who lands on a page clicks the call-to-action button or not.',

      namePoisson: 'Poisson',
      poissonTheory: 'Counts rare, independent events occurring at a constant average rate λ over a fixed interval of time, area, or volume: the limit of the Binomial as n→∞ and p→0 with np held fixed at λ. The same number λ sets both the center and the spread, its defining trait (mean equals variance).',
      poissonHistory: 'Published by Siméon Denis Poisson in 1837, applied to modeling wrongful-conviction rates in criminal and civil judgments. Abraham de Moivre had anticipated similar results as early as 1711, but the distribution kept Poisson’s name; its best-known early application came later, in Ladislaus Bortkiewicz’s 1898 study of Prussian cavalry deaths by horse-kick.',
      poissonUseCase: 'Call-center staffing: modeling how many calls arrive in a given hour when they occur independently at a roughly constant average rate.',

      nameExponential: 'Exponential',
      exponentialTheory: "Models the waiting time until the next event in a Poisson process: events happening continuously and independently at a constant rate λ. It's memoryless (having already waited doesn't change the odds of waiting longer), and that single property forces the exponential-decay shape; larger λ compresses the wait toward zero.",
      exponentialHistory: 'It falls directly out of the Poisson-process framework built up across the 19th century and formalized within 20th-century probability theory. Unlike Normal or Poisson, no single person is credited with discovering it as a named distribution.',
      exponentialUseCase: 'Reliability engineering: modeling the time to failure of a component with a constant hazard rate, such as a memoryless electronic part.',

      nameUniform: 'Uniform',
      uniformTheory: 'Models a quantity known only to lie somewhere in [a,b], with every equal-length subinterval equally likely: the natural assumption when nothing favors one point over another. The flat density 1/(b−a) is exactly the height needed to keep the area under the curve equal to 1.',
      uniformHistory: 'Not tied to a single historical figure: its origins are inconclusive; equiprobability reasoning goes back to 16th-century dice problems (Gerolamo Cardano), but its formalization as a continuous distribution is a byproduct of 20th-century measure-theoretic probability.',
      uniformUseCase: 'The base primitive of software random-number generators (e.g. Python’s random.random()), later transformed via inverse-CDF sampling to generate values from other distributions.',

      nameGamma: 'Gamma',
      gammaTheory: 'Generalizes the Exponential: it is the distribution of the sum of k independent exponential waiting times (integer k is the special case called Erlang). Small k gives a sharply decaying curve (k=1 is exactly the exponential) while larger k shifts the peak away from zero; the scale θ stretches the x-axis without changing that shape.',
      gammaHistory: 'The Gamma function itself, which the distribution is built on, comes from Leonhard Euler\'s 1729 letters to Christian Goldbach, extending the factorial to non-integer arguments; pure 18th-century analysis, not statistics. The Gamma distribution as a statistical object arrived about 165 years later, when Karl Pearson included it (his "Type III" curve) in his 1895 system of skew frequency curves.',
      gammaUseCase: 'Actuarial science: modeling the total size of insurance claims in a period: always positive, and typically right-skewed.',

      nameBeta: 'Beta',
      betaTheory: 'Models a quantity confined to (0,1): naturally, a probability or proportion. Its two parameters act like pseudo-counts of prior successes (α) and failures (β): raising α pulls mass toward 1, raising β pulls it toward 0, and raising both together tightens the curve around their shared mean.',
      betaHistory: 'Like the Gamma, its function comes from Euler\'s 18th-century work (linked to the Gamma function by B(α,β)=Γ(α)Γ(β)/Γ(α+β)) with the "beta" name introduced later by Jacques Binet in 1839. As a distribution it appears implicitly in Thomas Bayes\'s 1763 essay on inverse probability, and was formally added to Pearson\'s skew-curve system (as "Type I") in the same 1895 paper as the Gamma.',
      betaUseCase: "Bayesian A/B testing: representing belief about a website's true conversion rate after observing some conversions and non-conversions.",
    },
    scripts: {
      tablasMultiplicar: 'Multiplication tables',
      trianguloNumerico: 'Numeric triangle',
      maxSubarray: 'Maximum contiguous subarray sum',
      gravityThread: 'Thread under gravity blocks',
      chess3d: 'Three-dimensional chess',
      buildBuilding: 'Build a building',
      swordSmite: 'Smite 255 sword',
      swordSharpness: 'Sharpness 255 sword',
    },
    tm: {
      statusIdle: 'Waiting',
      statusRunning: 'Running…',
      statusHalted: 'Halted',
      statusLoop: '∞ Loop / step limit',
      reads: 'reads',
      writes: 'writes',
      moves: 'moves',
      dirRight: 'Right →',
      dirLeft: '← Left',
      goesTo: 'goes to',
      invokes: 'invokes',
      resumesAt: ', resumes at',
      noResume: ' (no resume)',
      finalCombHalts: 'final combination, the machine halts',
      stepUndone: '← step undone',
      tapeLabel: 'Tape',
      stepBackAvail: 'Step back (←): {n} step{s} available',
      stepBackNone: 'Step back (←): no steps to undo',
      invalidFile: 'Invalid file. Expected a Turing Machine JSON.',
      theoryTableTitle: 'Instructions & Final Combinations',
      theoryTableHtml: `
<h4>Turing Machine</h4>
<div class="tm-def">
  A <em>Turing machine</em> T over Σ is a triple
  <em>T = (K, q₀, I)</em> where K is a finite set of states,
  q₀ ∈ K is the initial state, and I is a partial function
  <em>I : K × (Σ ∪ {#}) → (Σ ∪ {#}) × {R, L} × K</em>.
</div>
<h4>Instruction</h4>
<div class="tm-def">
  An <em>instruction</em> is a quintuple
  <em>(qᵢ, s, t, D, qⱼ)</em> such that:<br>
  · qᵢ, qⱼ ∈ K &nbsp;(states)<br>
  · s, t ∈ Σ ∪ {#} &nbsp;(symbols)<br>
  · D ∈ {R, L} &nbsp;(direction)<br>
  · I(qᵢ, s) = (t, D, qⱼ)
</div>
<h4>Final combination</h4>
<div class="tm-def">
  A pair <em>(qᵢ, s)</em> is a <em>final combination</em>
  if it does not appear at the start of any instruction.
  The machine <em>halts</em> when it reads s in state qᵢ.
</div>
<p class="tm-ref">De Castro Korgi §6.1 · slides §1–5</p>`,
      theoryExecutionTitle: 'Instantaneous Configuration & Step',
      theoryExecutionHtml: `
<h4>Instantaneous configuration</h4>
<div class="tm-def">
  Expression <em>a₁…aᵢ₋₁ q aᵢ…aₙ</em>: the control unit
  is in state <em>q</em> scanning symbol <em>aᵢ</em>.
  Cells outside the range hold the blank #.
</div>
<h4>Computational step ⊢</h4>
<div class="tm-def">
  If <em>I(q, s) = (p, b, R)</em>:&nbsp; <em>…qsa… ⊢ …bpa…</em><br>
  If <em>I(q, s) = (p, b, L)</em>:&nbsp; <em>…cqs… ⊢ …pcb…</em>
</div>
<h4>Accepted language</h4>
<div class="tm-def">
  <em>L(M) = &#123; w ∈ Σ* : q₀w ⊢* w₁pw₂, p ∈ F &#125;</em><br>
  The machine accepts w if it halts in a final state.
</div>
<h4>Infinite loop</h4>
<div class="tm-def">
  If the same configuration repeats, the machine never halts.
  The simulator detects this automatically.
</div>
<p class="tm-ref">De Castro Korgi §6.1 · slides §6–16</p>`,
      theoryDiagramTitle: 'State Diagram',
      theoryDiagramHtml: `
<h4>Transition diagram</h4>
<div class="tm-def">
  The diagram is a <em>labeled digraph</em>:<br>
  · Nodes = states q ∈ K<br>
  · Arrows = instructions labeled <em>s|tD</em><br>
  &nbsp;&nbsp;(read s, write t, move D)
</div>
<h4>Conventions</h4>
<div class="tm-def">
  · Initial state: incoming arrow ►<br>
  · Active state: highlighted in real time<br>
  · Self-loop: circular arrow on the same cell<br>
  · Opposite arcs: curves on opposite sides
</div>
<p class="tm-ref">De Castro Korgi §6.1 · slides §6</p>`,
      theoryHistoryTitle: 'Configuration History & Accepted Language',
      theoryHistoryHtml: `
<h4>Configuration history</h4>
<div class="tm-def">
  Each row shows the instantaneous configuration <em>u q v</em>
  at that step. The highlighted cell is the head position.
</div>
<h4>Recursively enumerable (RE)</h4>
<div class="tm-def">
  A language L is <em>RE</em> if there is a TM M such that L(M) = L.
  L is <em>recursive</em> if, in addition, M halts on every input.
</div>
<h4>Loops and undecidability</h4>
<div class="tm-def">
  If the same configuration repeats, the TM never halts.
  The <em>halting problem</em> (does M halt on input w?)
  is <em>undecidable</em>, no general algorithm exists.
</div>
<p class="tm-ref">De Castro Korgi §7.5–§7.6</p>`,
      exCountOnes: 'Count ones: book example (slides §2)',
      exParity: 'Parity checker: q0=even, q1=odd (halts at end)',
      exUnaryAdd: 'Unary addition  111+11=11111  (slides §22)',
      exAddOneDecimal: 'Add 1 in decimal  2397→2398  (slides §31)',
      exBinaryIncrement: 'Binary increment  1011→1100',
      exSwapBits: 'Swap 0↔1 (complement bits)',
      exBusyBeaver2: 'Busy Beaver 2: writes 4 ones in 6 steps',
      exBusyBeaver3: 'Busy Beaver 3: writes 6 ones in 21 steps',
      exBlank: 'Blank machine (start from scratch)',
      loading: 'Loading…',
      emptyLibrary: 'No machines in the library yet. Be the first to upload one!',
      by: 'by',
      unknown: 'Unknown',
      idForCalls: 'ID for calls:',
      copy: 'Copy',
      copied: '✓ Copied',
      uploading: 'Uploading…',
      upload: 'Upload',
      errUploading: 'Error uploading:',
      uploadSuccess: 'Machine uploaded successfully!',
      valTitle: 'The title is required.',
      valDesc: 'The description is required.',
      valAuthor: 'The author is required.',
      valAlphMin: 'The alphabet Σ must have at least one symbol.',
      valSymSingle: 'The symbol "{s}" must be a single character.',
      valAlphDup: 'The alphabet Σ has duplicate symbols.',
      valStatesMin: 'The set of states K must have at least one state.',
      valStatesDup: 'The set of states K has duplicate entries.',
      valInitState: 'The initial state "{s}" does not belong to K = {K}.',
      valTapeInvalid: 'The tape contains symbols outside Σ ∪ {#}: {syms}',
      valIMin: 'I must have at least one instruction (the transition function cannot be empty).',
      valTransMalformed: 'Malformed transition key: "{key}", expected "state,symbol".',
      valTransState: 'Transition "{key}": state "{s}" ∉ K.',
      valTransSym: 'Transition "{key}": symbol "{s}" ∉ Σ ∪ {#}.',
      valInstrWrite: 'Instruction "{key}": writes "{s}" ∉ Σ ∪ {#}.',
      valInstrFormat: 'Instruction "{key}" → "{val}": invalid format. Expected ⟨symbol⟩⟨R|L⟩⟨state⟩ (e.g. 1Rq0, #Lq2) or a sub-machine call (e.g. 1R@copy-unary:q2).',
      valInstrNext: 'Instruction "{key}": next state "{s}" ∉ K.',
    },
  },
  projects: {
    tm: {
      loadMachineLabel: 'Load machine',
      browseLibrary: 'Browse machine library',
      library: 'Library',
      importTitle: 'Load machine from JSON file',
      importJson: 'Import JSON',
      guideTitle: 'JSON format guide and AI prompt generator',
      guideJson: 'JSON Guide',
      alphabetLabel: 'Alphabet Σ (space-separated)',
      initState: 'Initial state',
      maxSteps: 'Max steps',
      tableViewTitle: 'Transition table',
      table: 'Table',
      diagramViewTitle: 'State diagram',
      diagram: 'Diagram',
      tableHint: 'Format: <code>symbol Direction state</code>: e.g. <code>1Rq0</code> &nbsp;·&nbsp; <code>#Lq2</code>',
      clearTitle: 'Clear all instructions',
      clear: 'Clear',
      exportTitle: 'Export machine as JSON',
      exportBtn: 'Export',
      uploadTitle: 'Upload machine to library',
      uploadBtn: 'Upload',
      addStateTitle: 'Add state',
      removeStateTitle: 'Remove last state',
      diagramHint: 'Drag the ring to connect · Click edge to edit · Double-click to add state · <kbd>Ctrl+scroll</kbd> zoom · <kbd>Ctrl+0</kbd> reset',
      execution: 'Execution',
      resetTitle: 'Reset initial configuration (R)',
      reset: 'Reset',
      stepBackTitle: 'Step back (←)',
      stepBack: 'Back',
      step: 'Step',
      play: 'Play',
      pause: 'Pause',
      speed: 'Speed',
      tape: 'Tape',
      statusWaiting: 'Waiting',
      currentState: 'Current state',
      reading: 'Reading',
      headPos: 'Head position',
      steps: 'Steps',
      shortcuts: 'Shortcuts',
      shortcutsText: '<kbd>Space</kbd> play/pause &nbsp; <kbd>→</kbd> step &nbsp; <kbd>←</kbd> back &nbsp; <kbd>R</kbd> reset',
      history: 'Configuration history',
      historyHint: 'u <em>q</em> v: tape content around head',
      histStep: 'Step',
      histState: 'State',
      histTapeWindow: 'Tape window',
      jsonGuideTitle: 'JSON Format Guide',
      jsonStructure: 'Structure',
      jsonStructureDesc: 'The JSON file must be an object with these fields:',
      jsonFieldTitleDesc: 'Short and descriptive name. E.g. <em>"Copy the Ones"</em>.',
      jsonFieldDescDesc: 'What the machine does. Shown in the library detail view.',
      jsonFieldAuthorDesc: 'Name of the creator.',
      jsonFieldAlphabetDesc: 'Input symbols separated by spaces (Σ). <strong>Never include <code>#</code></strong>: it is the implicit blank. E.g. <em>"1 0 a"</em>.',
      jsonFieldStatesDesc: 'Array of state names (K). Must follow the pattern <code>q0, q1, q2 …</code> E.g. <em>["q0","q1","q2"]</em>.',
      jsonFieldInitStateDesc: 'Initial state q₀. Must be a member of <code>states</code>.',
      jsonFieldTapeDesc: 'Initial tape content. Each character must be in Σ. Use <code>#</code> or <code>_</code> for blank cells. Can be empty.',
      jsonFieldTransDesc: 'The instruction function I. Each entry defines an instruction (see below).',
      jsonTransFormat: 'Transition format',
      jsonTransDesc: 'Each key-value pair in <code>trans</code> encodes an instruction of T:',
      jsonTransLegend: '<li><code>q<em>i</em></code>: current state</li><li><code>s</code>: symbol read (Σ ∪ {#})</li><li><code>t</code>: symbol to write (Σ ∪ {#})</li><li><code>D</code>: direction: <code>R</code> (right) or <code>L</code> (left)</li><li><code>q<em>j</em></code>: next state</li>',
      jsonNoteHalt: 'The machine <strong>halts</strong> when it reaches a state-symbol pair with no defined transition, called a <em>final combination</em>.',
      jsonExample: 'Example',
      aiGenerator: 'AI Prompt Generator',
      aiDesc: 'Describe the machine you want and this tool will build a precise prompt you can paste into any AI (ChatGPT, Claude, Gemini…). The AI will return a JSON ready to import.',
      aiTips: '<strong>Tips for a good description:</strong> specify the input alphabet, what the machine should read, what it should write, and the expected final state of the tape.',
      descLabel: 'What should the machine do?',
      descPlaceholder: 'E.g. Read a binary string and replace each 1 with 0 and each 0 with 1 (bit complement).',
      generatePrompt: 'Generate prompt',
      copyAndPaste: 'Copy and paste this into your AI:',
      copy: 'Copy',
      machineLibrary: 'Machine Library',
      back: 'Back',
      closeLibrary: 'Close library',
      loadMachineBtn: 'Load machine',
      uploadMachine: 'Upload Machine',
      titleField: 'Title',
      titlePlaceholder: 'Short and descriptive name',
      authorField: 'Author',
      authorPlaceholder: 'Your name',
      descriptionField: 'Description',
      descriptionPlaceholder: 'Describe what this machine does…',
      uploadSubmit: 'Upload',
    },
  },
  settings: {
    title: 'Accessibility',
    closeLabel: 'Close settings',
    theme: {
      title: 'Theme',
      desc: 'Choose how the site looks to you.',
      system: 'System',
      light: 'Light',
      dark: 'Dark',
      custom: 'Custom',
      colorPrimary: 'Primary',
      colorText: 'Text',
      colorBg: 'Background',
      colorMuted: 'Muted',
      previewLabel: 'Preview',
      previewSection: 'Section title',
      previewBody: 'Body text content.',
      previewMuted: 'Secondary info.',
      previewNavHome: 'Home',
      previewNavAbout: 'About',
      previewNavProjects: 'Projects',
      previewBtn: 'Button',
      previewLink: 'Link',
      presetsLabel: 'Presets',
      presets: {
        grayscale: 'Grayscale',
        pastels: 'Pastels',
        warm: 'Warm',
        vintage: 'Vintage',
        neon: 'Neon',
      },
      cancel: 'Cancel',
      apply: 'Apply',
      warnTextBg: 'Text may not be readable on the background',
      warnPrimaryBg: 'Primary color may be hard to see',
      warnTextPrimary: 'Text on primary buttons may be hard to read',
    },
    font: {
      title: 'Font',
      desc: 'Choose a global font for the site.',
      default: 'Default',
    },
    lang: {
      title: 'Language',
      desc: 'Switch the interface language.',
    },
    reopen: {
      title: 'When returning',
      desc: 'What opens when you come back to juanma.cc.',
      home: 'Home',
      last: 'Last page',
    },
    page: {
      title: 'Page Settings',
      desc: 'Customize site behavior. Requires an authorized account.',
      signIn: 'Sign in with Google',
      signOut: 'Sign out',
      signedInAs: 'Signed in as',
      unauthorized: 'This account is not authorized.',
      defaultLanding: 'Default landing page',
      saved: 'Saved!',
      errorSaving: 'Error saving',
    },
    account: {
      title: 'Save your preferences',
      desc: 'Sign in with Google to keep your settings on your account, even if you clear your browsing history.',
      prompt: 'Sign in to save your settings to your account',
      infoLabel: 'More info',
      signIn: 'Sign in with Google',
      signOut: 'Sign out',
      saved: 'Your preferences are saved to your account.',
    },
    web: {
      active: 'The site is applying global settings.',
    },
    reset: 'Reset to default',
    resetHint: "Restores system defaults and stops applying the site's global settings.",
    storageNote: 'Settings are stored in your browser and persist between visits. They may be lost if you clear your browsing data or site history. Sign in to keep them on your account.',
  },
  space: {
    chat: 'Chat',
    title: 'Space',
    music: 'Music',
    library: 'Library',
    routine: 'Routine',
    content: 'Content',
    intro: 'Your personal area — private data and tools. Requires an authorized account.',
    settingsTitle: 'Web settings',
    web: {
      title: 'Web variables (live)',
      desc: 'Applied in real time to everyone on the site for 4 hours.',
      theme: 'Theme',
      font: 'Font',
      lang: 'Language',
      none: '— No change',
      apply: 'Apply to the web',
      remove: 'Remove',
      active: 'Applying to everyone',
    },
    kiosk: {
      title: 'Restrict to a page',
      desc: 'Sends every visitor to one page and blocks navigation for 1 hour. You (authorized) are exempt.',
      destination: 'Destination page',
      activate: 'Restrict now',
      release: 'Release',
      active: 'Restriction active',
    },
  },
  kiosk: {
    restricted: 'The site turned on a temporary restriction, so for now you stay on this page.',
    remaining: 'Time remaining',
    gotIt: 'Got it',
  },
  collage: {
    sections: 'Sections',
    projects: 'Projects',
    tools: 'Tools',
    games: 'Games',
    contact: 'Contact',
    about: 'About me',
    a11y: 'Accessibility',
    theme: 'Theme',
    system: 'System',
    light: 'Light',
    dark: 'Dark',
    language: 'Language',
    animations: 'Animations',
    more: 'More settings (font and colors)',
    goSpace: 'Open Space',
  },
  home: {
    commentsTitle: 'What do you think of me?',
    commentsLead: 'We may have worked together, shared a classroom or a trail, or you may have just found this page. Tell me honestly and respectfully what you think of me or my work: the good encourages me, and what I can improve helps me even more. I read everything.',
    commentsChat: 'Private chat',
    commentsChatText: 'Would you rather tell only me?',
    galleryOpen: 'See all photos',
    galleryTitle: 'Photos',
    photoAlt: 'Photo of Juanma',
    tagline: 'Computer Science student · Hiker and marathon runner · Minecraft technician',
    bio: `<p>Hi, I'm <strong>Juanma</strong>. I come from <a class="geo" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=1.4777072123416435,-77.01902130581522" data-map="https://maps.google.com/maps?q=1.4777072123416435,-77.01902130581522&z=13&output=embed"><svg class="geo-pin" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg><span class="geo-name">Las Mesas, Nariño</span><span class="geo-pop"></span></a>, I live in <a class="geo" target="_blank" rel="noopener" href="https://maps.app.goo.gl/YkSYszNc6iNqPaTS6" data-map="https://maps.google.com/maps?q=5.068173,-75.517339&z=13&output=embed"><svg class="geo-pin" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg><span class="geo-name">Manizales, Caldas</span><span class="geo-pop"></span></a> and I'm a <a class="geo geo--plain" target="_blank" rel="noopener" href="https://fcen.unal.edu.co/index.php?id=509">Computer Science</a> student at <a class="geo" target="_blank" rel="noopener" href="https://www.google.com/maps/place/Universidad+Nacional+de+Colombia+Sede+Manizales+-+Campus+La+Nubia/@5.0290382,-75.4724777,281m/data=!3m1!1e3!4m6!3m5!1s0x8e4765af7f225e41:0x668b66fb520b8cd3!8m2!3d5.0290643!4d-75.4728384!16s%2Fg%2F1tfgf8vx?entry=ttu" data-map="https://maps.google.com/maps?q=5.0290643,-75.4728384&z=16&output=embed"><svg class="geo-pin" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg><span class="geo-name">UNAL Manizales</span><span class="geo-pop"></span></a>. Before that I graduated from <a class="geo geo--plain" target="_blank" rel="noopener" href="https://betowa.sena.edu.co/oferta/analisis-y-desarrollo-de-software?search=Analisis+y+dise%C3%B1o+de&programId=136456&modality=V&level=6"><span class="geo-name">SENA</span></a> as a Technologist in Information Systems Analysis and Development. I started learning software development in 2020.</p><p>I love analyzing complex problems and finding the right solution for them, even when they have no direct application. First I understand the problem, then I try ideas, measure and improve.</p><p>I also get excited about new things, and I'm a hiker: I love coming home with muddy shoes. Here I gather part of what I do.</p>`,
    skillsTitle: 'What I can do for you',
    skillsView: 'View',
    skillsDetail: 'Detailed',
    skillsSummary: 'Summary',
    skillsEvidence: 'Where to see it',
    skillsTools: 'Tools',
    skillsLearning: 'Learning now',
    skillsPath: 'Path',
    builtTitle: "Projects I've been part of",
    goToSite: 'Go to site',
    builtCard1Title: 'Icfes para disciplinados',
    builtCard1Desc: 'A platform to share study material for the Colombian Saber 11 exam. Access with document: <strong>0123456789</strong> / password: <strong>ABCD</strong>',
    builtCard2Title: 'Catálogo boutique Arcur',
    builtCard2Desc: 'Product catalog for Colombian clothing brand Arcur, with a hidden admin CRUD system.',
    builtCard3Title: 'UNISMP',
    builtCard3Desc: 'Web app for a Minecraft SMP community: player profiles, content and social features. A team project built with React, Supabase and Firebase.',
    builtCard4Title: 'Número Pi',
    builtCard4Desc: "A site that displays thousands of digits of π — a small mathematical experiment to explore and search within pi's endless decimal expansion.",
    builtCard5Title: 'El Cóndor',
    builtCard5Desc: 'Platform for a Colombian real estate company selling land lots in Tolima, with projects, financing options and customer support. A collaborative build.',
    builtCard6Title: 'FCEN — UNAL',
    builtCard6Desc: 'Redesign and ongoing maintenance of the website of the Faculty of Exact and Natural Sciences (Universidad Nacional de Colombia, Manizales).',
    builtCard7Title: 'Droguerías Prevensur',
    builtCard7Desc: 'Online pharmacy from Pasto, Colombia: medicines, personal care and health products with home delivery.',
  },
  contact: {
    chatName: 'Private chat',
    chatDesc: 'No account needed',
    intro: "Let's talk! Pick whichever channel feels right and send me a message — I'd love to hear from you.",
    saveContact: 'Save contact',
  },
  a11y: {
    mainNav: 'Main navigation',
    toggleMenu: 'Toggle menu',
    close: 'Close',
    previous: 'Previous',
    next: 'Next',
    imageGallery: 'Image gallery',
    goHome: 'Go home',
    goBack: 'Go back',
    goBrand: 'See the brand',
  },
  notFound: {
    message: 'Page not found :/',
    goHome: 'Go home',
  },
  scripts: {
    intro1: 'If you want, you can access my small Python repository with:',
    intro2: 'To install the file directly you can use:',
    intro3: 'Some algorithms:',
    copy: 'Copy',
  },
  tools: {
    minecraft: {
      desc: 'Work out where to build a portal so that it links to another one. One block in the Nether equals 8 in the Overworld, the normal world.',
      coordsLabel: 'Your coordinates: X\u00a0Y\u00a0Z, separated by spaces',
      coordsHint: 'The height (Y) does not change. If you type only two numbers, they count as X and Z.',
      coordsError: 'Type three numbers (X\u00a0Y\u00a0Z) or just two (X\u00a0Z).',
      overworldToNether: 'From the Overworld to the Nether (÷ 8)',
      netherToOverworld: 'From the Nether to the Overworld (× 8)',
    },
    stringTool: {
      desc: 'Change a text without doing it by hand: repeat it, trim it, replace parts of it or add something to every character.',
      order: 'The changes are applied in the order you see the fields.',
      source: 'Your text',
      find: 'Find',
      replace: 'Replace with',
      charBefore: 'Add before each character',
      charAfter: 'Add after each character',
      start: 'Add at the start',
      end: 'Add at the end',
      repeat: 'Times to repeat it',
      parts: 'Split into N and keep the first part',
      numberError: 'Type a whole number greater than 0.',
      lengthError: 'The result would be longer than 1,000,000 characters. Try repeating it fewer times.',
      count: 'Your text: {n} characters. Result: {m}.',
      countOne: 'Your text: 1 character. Result: {m}.',
      result: 'Result',
    },
  },
  games: {
    tictactoe: {
      lead: 'When nobody makes a mistake, tic-tac-toe always ends in a draw. Try it on <b>Impossible</b>, which never loses. Below the board I explain how the machine thinks and how you can stop losing too.',
      boardLabel: 'Tic-tac-toe board',
      square: 'Square',
      modeLabel: 'You play against',
      modePc: 'The machine',
      modePvp: 'Another person',
      difficultyLabel: 'Difficulty',
      easy: 'Easy',
      medium: 'Medium',
      impossible: 'Impossible',
      markLabel: 'You play as',
      startsLabel: 'Who starts',
      startsYou: 'You',
      startsPc: 'The machine',
      analysis: 'Show analysis',
      newGame: 'New game',
      undo: 'Undo',
      hint: 'Hint',
      keys: 'Keyboard: <kbd>1</kbd> to <kbd>9</kbd> or the arrows to play, <kbd>H</kbd> hint, <kbd>U</kbd> undo, <kbd>N</kbd> new game.',
      scoreTitle: 'Score',
      resetScore: 'Reset score',
      scoreYou: 'You',
      scoreDraws: 'Draws',
      scorePc: 'Machine',
      scoreVsPc: 'Against the machine',
      scoreVsPerson: 'Against another person',
      yourTurn: 'Your turn ({mark})',
      pcThinking: 'The machine is thinking…',
      turnOf: '{mark} to move',
      youWin: 'You win!',
      pcWins: 'The machine wins!',
      draw: 'Draw!',
      oWins: 'O wins!',
      xWins: 'X wins!',
      noteDraw: 'When nobody makes a mistake, it always ends like this.',
      noteLoss: 'Use Undo and turn on the analysis to see which move let it slip.',
      noteWinEasy: 'Ready for the next level? Try Medium.',
      noteWinMedium: 'Ready for the next level? Try Impossible.',
      evalWin: 'Win',
      evalDraw: 'Draw',
      evalLoss: 'Loss',
      evalWinInOne: 'Wins in 1 move',
      evalWinIn: 'Wins in {n} moves',
      evalLossInOne: 'Loses in 1 move',
      evalLossIn: 'Loses in {n} moves',
      evalLineWin: '{mark} can win from here, whatever the other side does.',
      evalLineDraw: 'If nobody makes a mistake from here, the game is a draw.',
      howTitle: 'How the machine plays',
      treeText: 'Picture a tree: each branch is a move and leads to a new position. The tic-tac-toe tree is so small that the machine explores all of it. It holds exactly <b>255,168</b> possible games: X wins 131,184, O wins 77,904 and 46,080 end in a draw. They all pass through just <b>5,478</b> different positions, or 765 if you count as one those that match when you turn or mirror the board.',
      minimaxTitle: 'Minimax',
      minimaxText: 'On <em>Impossible</em> the machine uses <b>minimax</b>. First it scores every ending: \\(+1\\) if it wins, \\(-1\\) if it loses and \\(0\\) for a draw. Then it carries those scores up the tree: on its turn it picks the move with the highest score and, on yours, it assumes you will make the one that suits it least, the lowest score.',
      formula: '\\[ v(s) = \\begin{cases} u(s) & \\text{if } s \\text{ is a finished game} \\\\ \\max_{a}\\, v(s_a) & \\text{if the machine moves} \\\\ \\min_{a}\\, v(s_a) & \\text{if you move} \\end{cases} \\]',
      formulaLegend: 'Here \\(u(s)\\) is the score of a finished game and \\(s_a\\) is the position you reach from \\(s\\) with the move \\(a\\).',
      minimaxWhy: 'The empty board scores \\(0\\): when nobody makes a mistake, tic-tac-toe is a draw. That is why you cannot beat the machine. You would need a move it did not foresee, and minimax has already checked them all. If one of them led you to a win, that branch would score \\(-1\\) and the machine would not have made the move that allows it.',
      refineTitle: 'Four improvements',
      refineDepth: '<b>Win fast, lose slowly.</b> A win is worth \\(10 - n\\), where \\(n\\) is the number of moves left until the end, and a loss is worth \\(n - 10\\). Among several winning moves, the machine picks the shortest one and does not drag the game out.',
      refineMemo: '<b>Memory.</b> The same position can be reached with the moves in a different order, so the machine keeps what it has already worked out instead of repeating it. That is called memoization. It solves the tree only once, in hundredths of a second, and every later move is instant.',
      refineTraps: '<b>Setting traps.</b> Often several moves are equally good: they all lead to a draw. Instead of choosing at random, the machine prefers the one that leaves you the most losing replies. That is why it always opens in a corner when it starts: 7 of your 8 possible replies lose.',
      refineAnalysis: '<b>Analysis.</b> <em>Show analysis</em> uses the same calculation: it marks each free square as a win, a draw or a loss for whoever has the turn, if nobody makes a mistake afterwards. <em>Hint</em> points out the best of those squares.',
      levelsTitle: 'Difficulty levels',
      levelEasy: '<b>Easy.</b> Plays at random, although it usually completes three in a row when it already has two.',
      levelMedium: '<b>Medium.</b> Looks one move ahead: it completes its line, blocks yours and, if there is neither, prefers the center and then the corners. If you start, you can always beat it with a double threat. If the machine starts, the best you can do is draw.',
      levelImpossible: '<b>Impossible.</b> Uses the full minimax above, traps included. It never loses: the best you can get is a draw.',
      strategyTitle: 'How to always draw, or win',
      strategyIntro: 'If you play well, the worst that can happen is a draw. So the goal is twofold: never lose, and make the most of any mistake. The squares are numbered from 1 to 9 like this:',
      numberingCaption: 'Left to right and top to bottom: 5 is the center; 1, 3, 7 and 9 are the corners, and 2, 4, 6 and 8 are the edges.<span class="if-keys"> The keyboard uses the same numbers.</span>',
      forkTitle: 'The key idea: the double threat',
      forkText: 'A <b>double threat</b> is a move that gives you two ways to complete three in a row at once. Your opponent can only block one, so you win with the other. Against someone who always blocks, it is the only way to win.',
      forkCaption: 'X played 1, 5 and 7 and now threatens 3 and 4 at once. O can only block one.',
      rulesTitle: 'What to play on each turn',
      rule1: '<b>Win:</b> if you have two in a row, complete the third.',
      rule2: '<b>Block:</b> if your opponent has two in a row, take the third square.',
      rule3: '<b>Double threat:</b> if you can create two threats at once, do it.',
      rule4: '<b>Prevent the double threat:</b> if your opponent can create one on their next move, stop it. The best way is to threaten first and force them to answer on a square that does not help them.',
      rule5: '<b>Center:</b> take it if it is free.',
      rule6: '<b>Opposite corner:</b> if your opponent is in a corner, take the opposite one.',
      rule7: '<b>Free corner:</b> take any free corner.',
      rule8: '<b>Free edge:</b> take any free edge.',
      rulesNote: 'Always apply the first rule you can. The list comes from Newell and Simon (1972) and, if you follow it, you never lose. The trickiest one is rule 4: if you block the wrong square you also lose, as the trap further down shows.',
      firstTitle: 'If you play first (X)',
      first1: '<b>Open in a corner.</b> It is the opening that leaves your opponent the fewest ways out: of their 8 replies, only the center draws and the other 7 lose.',
      first2: '<b>If they answer on an edge or in another corner, you can always win.</b> For example, you play 1 and they answer 2. Take 5: you threaten 9 and they have to block there. Now play 7 and you threaten 3 and 4 at once.',
      first3: '<b>If they take the center,</b> play the opposite corner, 9. If they now take a corner, your block creates a double threat. If they take an edge, block what you need to and the game ends in a draw.',
      first4: '<b>Other openings.</b> The center is good too: answering on an edge loses and answering in a corner draws. An edge is the weakest opening: if both sides played at random, it would win 54% of the time, compared with 61% from a corner and 69% from the center.',
      secondTitle: 'If you play second (O)',
      second1: '<b>Against a corner,</b> take the center. It is the only move that does not lose.',
      second2: '<b>Against the center,</b> take a corner. Any edge loses.',
      second3: '<b>Against an edge,</b> take the center, one of the two corners next to it or the opposite edge.',
      trapText: '<b>The classic trap.</b> X plays 1, you take the center and X answers in the opposite corner, 9. The tempting move is another corner, and it loses: at 3 or 7 you make a threat, X blocks it and that very block creates a double threat. The right answer is an edge (2, 4, 6 or 8): your threat forces X to block where it does not help.',
      trapCaption: 'After 1, 5 and 9, O plays: any edge (gray) keeps the draw and either free corner (red) loses.',
      winTitle: 'How to win',
      winText: 'Nobody beats a player who makes no mistakes. What you can do is make it hard for them. As X, open in a corner and make the most of any reply other than the center. As O, hold the draw and answer the first mistake with a double threat. Practice with <em>Show analysis</em>: teal squares win, gray squares draw and red squares lose. Then turn it off and try to see them on your own.',
    },
    minesweeper: {
      lead: 'Open every square that has no mine. Each number says how many mines there are in the 8 squares around it. Press and hold a square, or right-click it, to place or remove a flag.',
      boardLabel: 'Minesweeper board',
      height: 'Height',
      width: 'Width',
      sizeError: 'Type whole numbers from 5 to 40.',
      newGame: 'New game',
      ready: 'Open any square: the first one never has a mine.',
      won: 'Cleared in {time}!',
      lost: 'Boom! There was a mine there.',
      statTime: 'Time',
      statCleared: 'Cleared',
      statMines: 'Mines',
      statScore: 'Points',
      note: 'Points: 25 per open square, minus 1 per second. Your game is saved automatically in this browser.',
      keys: 'Keyboard: the arrows to move, <kbd>Enter</kbd> open, <kbd>F</kbd> flag, <kbd>N</kbd> new game.',
      cell: 'Row {r}, column {c}',
      cellClosed: 'closed',
      cellFlag: 'flagged',
      cellMine: 'mine',
      cellOpen: 'mines around: {n}',
    },
    sudoku: {
      lead: 'Fill in the grid: every row, every column and every 3\u00a0×\u00a03 box holds the numbers 1 to 9, without repeating any. Each board has a single solution.',
      boardLabel: 'Sudoku board',
      difficultyLabel: 'Difficulty',
      easy: 'Easy',
      medium: 'Medium',
      hard: 'Hard',
      newGame: 'New game',
      notes: 'Notes',
      erase: 'Erase',
      undo: 'Undo',
      hint: 'Hint',
      time: 'Time',
      left: 'Left',
      start: 'Pick a square, then a number.',
      replaced: 'New board. If you tapped it by accident, Undo brings back the previous one.',
      fixed: 'That number comes with the board.',
      dupRow: '{n} is already in this row.',
      dupCol: '{n} is already in this column.',
      dupBox: '{n} is already in this box.',
      full: 'Some numbers are repeated. They are marked in red.',
      solved: 'Solved in {time}!',
      hintBox: 'In this box, {n} only fits here.',
      hintRow: 'In this row, {n} only fits here.',
      hintCol: 'In this column, {n} only fits here.',
      hintCell: 'Only {n} fits here: the others are already in its row, its column or its box.',
      hintDeep: '{n} goes here. To see why, note down the possible numbers and rule them out.',
      hintWrong: 'This {n} does not go here.',
      note: 'Notes lets you jot down several possible numbers in a square. You never have to guess. Your game is saved automatically in this browser.',
      keys: 'Keyboard: the arrows to move, <kbd>1</kbd> to <kbd>9</kbd> to write, <kbd>Space</kbd> notes, <kbd>Del</kbd> erase, <kbd>U</kbd> undo, <kbd>H</kbd> hint.',
      cell: 'Row {r}, column {c}',
      given: 'from the board',
      empty: 'empty',
    },
  },
}
