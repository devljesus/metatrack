// MetaTrack Application Controller
class App {
  constructor() {
    this.currentFilterType = 'status';
    this.currentFilterValue = 'all';
    this.searchQuery = '';
    this.sortBy = 'date-asc';

    // DOM Elements
    this.goalsGrid = document.getElementById('goals-grid');
    this.emptyState = document.getElementById('empty-state');
    this.viewTitle = document.getElementById('view-title');
    this.viewSubtitle = document.getElementById('view-subtitle');
    this.searchInput = document.getElementById('search-input');
    this.btnClearSearch = document.getElementById('btn-clear-search');
    this.sortSelect = document.getElementById('sort-select');

    // Modal
    this.modal = document.getElementById('goal-modal');
    this.modalTitle = document.getElementById('modal-title');
    this.form = document.getElementById('goal-form');
    this.milestonesListContainer = document.getElementById('form-milestones-list');
  }

  async init() {
    await window.store.init();

    window.store.subscribe(() => {
      this.refresh();
    });

    this.setupNavigation();
    this.setupSearchAndSort();
    this.setupModalEvents();
    this.setupCardDelegation();
    this.setupBackupEvents();
    this.setupKeyboardShortcuts();

    this.refresh();
  }

  refresh() {
    const allGoals = window.store.getGoals();
    Views.renderStats(allGoals);

    let filtered = [...allGoals];

    // Aplicar Filtro de Navegación
    if (this.currentFilterType === 'status') {
      if (this.currentFilterValue === 'in_progress') {
        filtered = filtered.filter(g => g.status === 'in_progress' && g.progress < 100);
      } else if (this.currentFilterValue === 'completed') {
        filtered = filtered.filter(g => g.status === 'completed' || g.progress === 100);
      } else if (this.currentFilterValue === 'due_soon') {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        filtered = filtered.filter(g => {
          if (!g.targetDate || g.status === 'completed' || g.progress === 100) return false;
          const target = new Date(g.targetDate + 'T00:00:00');
          const diffDays = Math.ceil((target - today) / (1000 * 60 * 60 * 24));
          return diffDays >= 0 && diffDays <= 30;
        });
      }
    } else if (this.currentFilterType === 'timeframe') {
      filtered = filtered.filter(g => g.timeframe === this.currentFilterValue);
    } else if (this.currentFilterType === 'category') {
      filtered = filtered.filter(g => g.category === this.currentFilterValue);
    }

    // Aplicar Buscador
    if (this.searchQuery) {
      const q = this.searchQuery.toLowerCase();
      filtered = filtered.filter(g => {
        const titleMatch = g.title && g.title.toLowerCase().includes(q);
        const purposeMatch = g.purpose && g.purpose.toLowerCase().includes(q);
        const descMatch = g.description && g.description.toLowerCase().includes(q);
        const milestoneMatch = g.milestones && g.milestones.some(m => m.text.toLowerCase().includes(q));
        return titleMatch || purposeMatch || descMatch || milestoneMatch;
      });
    }

    // Aplicar Ordenamiento
    this.sortGoals(filtered);

    Views.renderGoalsList(filtered, this.goalsGrid, this.emptyState);
  }

  sortGoals(goals) {
    const priorityWeight = { high: 3, medium: 2, low: 1 };

    goals.sort((a, b) => {
      switch (this.sortBy) {
        case 'date-asc':
          if (!a.targetDate) return 1;
          if (!b.targetDate) return -1;
          return new Date(a.targetDate) - new Date(b.targetDate);
        case 'progress-desc':
          return (b.progress || 0) - (a.progress || 0);
        case 'progress-asc':
          return (a.progress || 0) - (b.progress || 0);
        case 'priority-desc':
          return (priorityWeight[b.priority] || 0) - (priorityWeight[a.priority] || 0);
        case 'recent':
          return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        default:
          return 0;
      }
    });
  }

  setupNavigation() {
    const links = document.querySelectorAll('.sidebar-nav .nav-link');
    links.forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        links.forEach(l => l.classList.remove('active'));
        link.classList.add('active');

        this.currentFilterType = link.dataset.filterType;
        this.currentFilterValue = link.dataset.filterValue;

        // Actualizar Título
        const label = link.querySelector('.nav-label')?.textContent || 'Metas';
        this.viewTitle.textContent = label;

        this.refresh();
      });
    });

    document.getElementById('btn-empty-action')?.addEventListener('click', () => {
      this.openGoalModal();
    });
  }

  setupSearchAndSort() {
    this.searchInput.addEventListener('input', (e) => {
      this.searchQuery = e.target.value.trim();
      this.btnClearSearch.style.display = this.searchQuery ? 'block' : 'none';
      this.refresh();
    });

    this.btnClearSearch.addEventListener('click', () => {
      this.searchInput.value = '';
      this.searchQuery = '';
      this.btnClearSearch.style.display = 'none';
      this.refresh();
    });

    this.sortSelect.addEventListener('change', (e) => {
      this.sortBy = e.target.value;
      this.refresh();
    });
  }

  setupCardDelegation() {
    this.goalsGrid.addEventListener('click', (e) => {
      // Toggle Milestone Checkbox
      const checkBtn = e.target.closest('[data-action="toggle-milestone"]');
      if (checkBtn) {
        const goalId = checkBtn.dataset.goalId;
        const milestoneId = checkBtn.dataset.milestoneId;
        window.store.toggleMilestone(goalId, milestoneId);
        return;
      }

      // Delete Milestone
      const delMsBtn = e.target.closest('[data-action="delete-milestone"]');
      if (delMsBtn) {
        const goalId = delMsBtn.dataset.goalId;
        const milestoneId = delMsBtn.dataset.milestoneId;
        window.store.deleteMilestone(goalId, milestoneId);
        this.showToast('Hito eliminado', 'info');
        return;
      }

      // Quick Add Milestone Button
      const quickAddBtn = e.target.closest('.btn-submit-quick-milestone');
      if (quickAddBtn) {
        const goalId = quickAddBtn.dataset.goalId;
        const input = quickAddBtn.parentElement.querySelector('.quick-add-input');
        if (input && input.value.trim()) {
          window.store.addMilestone(goalId, input.value.trim());
          input.value = '';
          this.showToast('Hito añadido exitosamente', 'success');
        }
        return;
      }

      // Edit Goal
      const editBtn = e.target.closest('[data-action="edit"]');
      if (editBtn) {
        const goalId = editBtn.dataset.id;
        const goal = window.store.getGoalById(goalId);
        if (goal) {
          this.openGoalModal(goal);
        }
        return;
      }

      // Finalizar Meta Ahora (marcar al 100% y completar)
      const finishBtn = e.target.closest('[data-action="complete-goal"]');
      if (finishBtn) {
        const goalId = finishBtn.dataset.id;
        window.store.completeGoal(goalId);
        return;
      }

      // Reabrir Meta
      const reopenBtn = e.target.closest('[data-action="reopen-goal"]');
      if (reopenBtn) {
        const goalId = reopenBtn.dataset.id;
        window.store.reopenGoal(goalId);
        this.showToast('Meta reabierta para seguir avanzando', 'info');
        return;
      }

      // Delete Goal
      const deleteBtn = e.target.closest('[data-action="delete"]');
      if (deleteBtn) {
        const goalId = deleteBtn.dataset.id;
        const goal = window.store.getGoalById(goalId);
        if (goal && confirm(`¿Estás seguro de eliminar la meta "${goal.title}"?`)) {
          window.store.deleteGoal(goalId);
          this.showToast('Meta eliminada', 'info');
        }
        return;
      }
    });

    // Enter en quick-add input
    this.goalsGrid.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.classList.contains('quick-add-input')) {
        e.preventDefault();
        const goalId = e.target.dataset.goalId;
        if (goalId && e.target.value.trim()) {
          window.store.addMilestone(goalId, e.target.value.trim());
          e.target.value = '';
          this.showToast('Hito añadido exitosamente', 'success');
        }
      }
    });
  }

  setupModalEvents() {
    const btnOpen = document.getElementById('btn-open-new-goal');
    const btnClose = document.getElementById('btn-close-modal');
    const btnCancel = document.getElementById('btn-cancel-modal');
    const btnAddMs = document.getElementById('btn-form-add-milestone');

    btnOpen.addEventListener('click', () => this.openGoalModal());
    btnClose.addEventListener('click', () => this.closeGoalModal());
    btnCancel.addEventListener('click', () => this.closeGoalModal());

    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal) this.closeGoalModal();
    });

    btnAddMs.addEventListener('click', () => {
      this.addMilestoneRow();
    });

    this.milestonesListContainer.addEventListener('click', (e) => {
      const delBtn = e.target.closest('.btn-remove-milestone');
      if (delBtn) {
        delBtn.closest('.form-milestone-row').remove();
      }
    });

    this.form.addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveGoalFromForm();
    });
  }

  openGoalModal(goal = null) {
    this.form.reset();
    this.milestonesListContainer.innerHTML = '';

    const idInput = document.getElementById('form-goal-id');
    const titleInput = document.getElementById('form-title');
    const purposeInput = document.getElementById('form-purpose');
    const catInput = document.getElementById('form-category');
    const timeInput = document.getElementById('form-timeframe');
    const prioInput = document.getElementById('form-priority');
    const dateInput = document.getElementById('form-target-date');
    const statusInput = document.getElementById('form-status');

    if (goal) {
      this.modalTitle.textContent = 'Editar Meta';
      idInput.value = goal.id;
      titleInput.value = goal.title || '';
      purposeInput.value = goal.purpose || '';
      catInput.value = goal.category || 'carrera';
      timeInput.value = goal.timeframe || 'medium';
      prioInput.value = goal.priority || 'medium';
      dateInput.value = goal.targetDate || '';
      statusInput.value = goal.status || 'in_progress';

      (goal.milestones || []).forEach(m => {
        this.addMilestoneRow(m.text, m.done, m.id);
      });
    } else {
      this.modalTitle.textContent = 'Nueva Meta';
      idInput.value = '';
      
      // Fecha límite por defecto (ej: 3 meses a futuro)
      const d = new Date();
      d.setMonth(d.getMonth() + 3);
      dateInput.value = d.toISOString().split('T')[0];

      // Añadir 2 filas de hitos sugeridas
      this.addMilestoneRow('Definir plan y primer paso clave');
      this.addMilestoneRow('Ejecutar acción principal');
    }

    this.modal.classList.add('is-open');
    setTimeout(() => {
      if (titleInput) {
        titleInput.focus();
        titleInput.select();
      }
    }, 60);
  }

  closeGoalModal() {
    this.modal.classList.remove('is-open');
  }

  addMilestoneRow(text = '', done = false, id = null) {
    const row = document.createElement('div');
    row.className = 'form-milestone-row';
    row.innerHTML = `
      <input type="text" class="form-input" value="${escapeHTML(text)}" placeholder="Descripción del hito o paso..." required>
      <input type="hidden" class="ms-done" value="${done ? 'true' : 'false'}">
      <input type="hidden" class="ms-id" value="${id || ''}">
      <button type="button" class="btn-remove-milestone" title="Eliminar fila">
        <i class="fa-solid fa-trash-can"></i>
      </button>
    `;
    this.milestonesListContainer.appendChild(row);
  }

  saveGoalFromForm() {
    const id = document.getElementById('form-goal-id').value;
    const title = document.getElementById('form-title').value.trim();
    const purpose = document.getElementById('form-purpose').value.trim();
    const category = document.getElementById('form-category').value;
    const timeframe = document.getElementById('form-timeframe').value;
    const priority = document.getElementById('form-priority').value;
    const targetDate = document.getElementById('form-target-date').value;
    const status = document.getElementById('form-status').value;

    if (!title) {
      this.showToast('Por favor escribe un título para la meta', 'error');
      return;
    }

    const milestoneRows = this.milestonesListContainer.querySelectorAll('.form-milestone-row');
    const milestones = [];
    milestoneRows.forEach(row => {
      const text = row.querySelector('.form-input').value.trim();
      const done = row.querySelector('.ms-done').value === 'true';
      const mId = row.querySelector('.ms-id').value;
      if (text) {
        milestones.push({
          id: mId || 'm-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
          text,
          done
        });
      }
    });

    if (status === 'completed') {
      milestones.forEach(m => m.done = true);
    }

    if (id) {
      const updated = window.store.updateGoal(id, {
        title,
        purpose,
        category,
        timeframe,
        priority,
        targetDate,
        status,
        milestones,
        ...(status === 'completed' ? { completedAt: new Date().toISOString(), progress: 100 } : {})
      });
      if (status === 'completed') {
        this.celebrateGoal(updated);
      } else {
        this.showToast('Meta actualizada exitosamente', 'success');
      }
    } else {
      const created = window.store.addGoal({
        title,
        purpose,
        category,
        timeframe,
        priority,
        targetDate,
        status,
        milestones,
        ...(status === 'completed' ? { completedAt: new Date().toISOString(), progress: 100 } : {})
      });
      if (status === 'completed') {
        this.celebrateGoal(created);
      } else {
        this.showToast('¡Meta creada con éxito!', 'success');
      }
    }

    this.closeGoalModal();
  }

  setupBackupEvents() {
    document.getElementById('btn-export-data')?.addEventListener('click', async () => {
      const res = await window.store.exportBackup();
      if (res.success) {
        this.showToast('Copia de respaldo exportada correctamente', 'success');
      } else if (!res.canceled) {
        this.showToast('Error al exportar: ' + (res.error || ''), 'error');
      }
    });

    document.getElementById('btn-import-data')?.addEventListener('click', async () => {
      if (confirm('Importar datos reemplazará las metas actuales. ¿Deseas continuar?')) {
        const res = await window.store.importBackup();
        if (res.success) {
          this.showToast('Metas importadas exitosamente', 'success');
        } else if (!res.canceled) {
          this.showToast('Error al importar archivo: ' + (res.error || ''), 'error');
        }
      }
    });
  }

  setupKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
      const isInput = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        this.openGoalModal();
      } else if (e.key === 'Escape' && this.modal.classList.contains('is-open')) {
        this.closeGoalModal();
      }
    });
  }

  celebrateGoal(goal) {
    let diffDays = 0;
    if (goal.targetDate) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const target = new Date(goal.targetDate + 'T00:00:00');
      diffDays = Math.ceil((target - today) / (1000 * 60 * 60 * 24));
    }

    const earlyMsg = diffDays > 0 ? ` (¡Lograda ${diffDays} días antes de lo estipulado!)` : '';
    this.showToast(`🏆 ¡Felicitaciones! Has completado la meta: "${goal.title}"${earlyMsg}`, 'success');
    
    if (window.electronAPI && window.electronAPI.showNotification) {
      window.electronAPI.showNotification({
        title: '🏆 ¡Meta Conquistada!',
        body: `Has completado al 100%: ${goal.title}${earlyMsg}`
      });
    }

    this.triggerConfetti();
  }

  triggerConfetti() {
    const canvas = document.getElementById('confetti-canvas');
    if (!canvas) return;

    canvas.style.display = 'block';
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const particles = [];
    const colors = ['#6366f1', '#38bdf8', '#10b981', '#f59e0b', '#ec4899', '#a855f7'];

    for (let i = 0; i < 120; i++) {
      particles.push({
        x: canvas.width / 2,
        y: canvas.height / 2,
        vx: (Math.random() - 0.5) * 16,
        vy: (Math.random() - 0.7) * 16,
        size: Math.random() * 8 + 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        rotation: Math.random() * 360,
        vr: (Math.random() - 0.5) * 10,
        opacity: 1
      });
    }

    let frame = 0;
    function animate() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.35; // Gravedad
        p.rotation += p.vr;
        p.opacity -= 0.012;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation * Math.PI) / 180);
        ctx.globalAlpha = Math.max(0, p.opacity);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        ctx.restore();
      });

      frame++;
      if (frame < 90) {
        requestAnimationFrame(animate);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        canvas.style.display = 'none';
      }
    }

    animate();
  }

  showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const iconMap = {
      success: '<i class="fa-solid fa-circle-check" style="color: #34d399;"></i>',
      error: '<i class="fa-solid fa-circle-exclamation" style="color: #f87171;"></i>',
      info: '<i class="fa-solid fa-circle-info" style="color: #38bdf8;"></i>'
    };

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `${iconMap[type] || iconMap.info} <span>${escapeHTML(message)}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 3200);
  }
}

window.app = new App();
document.addEventListener('DOMContentLoaded', () => {
  window.app.init();
});
