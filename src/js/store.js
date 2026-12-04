// MetaTrack Store & State Management
class Store {
  constructor() {
    this.data = {
      goals: [],
      settings: {
        theme: 'dark'
      }
    };
    this.listeners = [];
    this.isLoaded = false;
  }

  async init() {
    try {
      if (window.electronAPI && window.electronAPI.loadGoalsData) {
        this.data = await window.electronAPI.loadGoalsData();
      } else {
        const saved = localStorage.getItem('metatrack_goals_data');
        if (saved) {
          this.data = JSON.parse(saved);
        }
      }

      if (!Array.isArray(this.data.goals)) {
        this.data.goals = [];
      }

      this.isLoaded = true;
      this.notify();
    } catch (err) {
      console.error('Error al inicializar el store:', err);
    }
  }

  subscribe(listener) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  notify() {
    this.listeners.forEach(fn => fn(this.data));
  }

  async save() {
    try {
      if (window.electronAPI && window.electronAPI.saveGoalsData) {
        await window.electronAPI.saveGoalsData(this.data);
      } else {
        localStorage.setItem('metatrack_goals_data', JSON.stringify(this.data));
      }
      this.notify();
    } catch (err) {
      console.error('Error al guardar datos:', err);
    }
  }

  getGoals() {
    return this.data.goals || [];
  }

  getGoalById(id) {
    return this.data.goals.find(g => g.id === id);
  }

  addGoal(goalData) {
    const id = 'meta-' + Date.now();
    const milestones = (goalData.milestones || []).map((m, idx) => ({
      id: 'm-' + Date.now() + '-' + idx,
      text: typeof m === 'string' ? m : m.text,
      done: typeof m === 'object' && m.done ? true : false
    }));

    const newGoal = {
      id,
      title: goalData.title.trim(),
      description: goalData.description || '',
      purpose: goalData.purpose || '',
      category: goalData.category || 'carrera',
      timeframe: goalData.timeframe || 'medium',
      priority: goalData.priority || 'medium',
      targetDate: goalData.targetDate || '',
      status: goalData.status || 'in_progress',
      createdAt: new Date().toISOString(),
      milestones,
      progress: 0
    };

    this.recalculateGoalProgress(newGoal);
    this.data.goals.unshift(newGoal);
    this.save();
    return newGoal;
  }

  updateGoal(id, updates) {
    const idx = this.data.goals.findIndex(g => g.id === id);
    if (idx !== -1) {
      this.data.goals[idx] = { ...this.data.goals[idx], ...updates };
      this.recalculateGoalProgress(this.data.goals[idx]);
      this.save();
      return this.data.goals[idx];
    }
    return null;
  }

  deleteGoal(id) {
    this.data.goals = this.data.goals.filter(g => g.id !== id);
    this.save();
  }

  toggleMilestone(goalId, milestoneId) {
    const goal = this.getGoalById(goalId);
    if (!goal || !Array.isArray(goal.milestones)) return;

    const ms = goal.milestones.find(m => m.id === milestoneId);
    if (ms) {
      ms.done = !ms.done;
      const was100 = goal.progress === 100;
      this.recalculateGoalProgress(goal);

      // Si recién alcanza el 100%, festejar!
      if (!was100 && goal.progress === 100) {
        goal.status = 'completed';
        if (window.app && window.app.celebrateGoal) {
          window.app.celebrateGoal(goal);
        }
      } else if (was100 && goal.progress < 100 && goal.status === 'completed') {
        goal.status = 'in_progress';
      }

      this.save();
    }
  }

  addMilestone(goalId, text) {
    const goal = this.getGoalById(goalId);
    if (!goal || !text.trim()) return;

    if (!Array.isArray(goal.milestones)) {
      goal.milestones = [];
    }

    goal.milestones.push({
      id: 'm-' + Date.now(),
      text: text.trim(),
      done: false
    });

    this.recalculateGoalProgress(goal);
    this.save();
  }

  deleteMilestone(goalId, milestoneId) {
    const goal = this.getGoalById(goalId);
    if (!goal || !Array.isArray(goal.milestones)) return;

    goal.milestones = goal.milestones.filter(m => m.id !== milestoneId);
    this.recalculateGoalProgress(goal);
    this.save();
  }

  recalculateGoalProgress(goal) {
    if (!goal.milestones || goal.milestones.length === 0) {
      if (goal.status === 'completed') {
        goal.progress = 100;
        if (!goal.completedAt) goal.completedAt = new Date().toISOString();
      }
      return;
    }

    const total = goal.milestones.length;
    const completed = goal.milestones.filter(m => m.done).length;
    goal.progress = Math.round((completed / total) * 100);

    if (goal.progress === 100 && goal.status !== 'completed') {
      goal.status = 'completed';
      if (!goal.completedAt) goal.completedAt = new Date().toISOString();
    } else if (goal.progress < 100 && goal.status === 'completed') {
      goal.status = 'in_progress';
      delete goal.completedAt;
    }
  }

  completeGoal(id) {
    const goal = this.getGoalById(id);
    if (!goal) return;

    goal.status = 'completed';
    goal.progress = 100;
    goal.completedAt = new Date().toISOString();

    if (Array.isArray(goal.milestones)) {
      goal.milestones.forEach(m => m.done = true);
    }

    this.save();

    if (window.app && window.app.celebrateGoal) {
      window.app.celebrateGoal(goal);
    }
  }

  reopenGoal(id) {
    const goal = this.getGoalById(id);
    if (!goal) return;

    goal.status = 'in_progress';
    delete goal.completedAt;

    if (Array.isArray(goal.milestones) && goal.milestones.length > 0) {
      // Desmarcar el último hito para reflejar que vuelve a estar activo
      goal.milestones[goal.milestones.length - 1].done = false;
      this.recalculateGoalProgress(goal);
    } else {
      goal.progress = 80;
    }

    this.save();
  }

  async exportBackup() {
    if (window.electronAPI && window.electronAPI.exportData) {
      return await window.electronAPI.exportData(this.data);
    }
    // Web fallback
    const blob = new Blob([JSON.stringify(this.data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `metatrack_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    return { success: true };
  }

  async importBackup() {
    if (window.electronAPI && window.electronAPI.importData) {
      const res = await window.electronAPI.importData();
      if (res.success && res.data) {
        this.data = res.data;
        this.notify();
      }
      return res;
    }
    return { success: false, error: 'Función no disponible en navegador' };
  }
}

window.store = new Store();
