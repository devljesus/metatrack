// MetaTrack Views & Rendering Engine
const CATEGORIES = {
  carrera: { name: 'Carrera & Trabajo', icon: '<i class="fa-solid fa-briefcase"></i>', badgeClass: 'badge-cat-carrera' },
  finanzas: { name: 'Finanzas & Ahorro', icon: '<i class="fa-solid fa-wallet"></i>', badgeClass: 'badge-cat-finanzas' },
  aprendizaje: { name: 'Aprendizaje', icon: '<i class="fa-solid fa-graduation-cap"></i>', badgeClass: 'badge-cat-aprendizaje' },
  salud: { name: 'Salud & Fitness', icon: '<i class="fa-solid fa-heart-pulse"></i>', badgeClass: 'badge-cat-salud' },
  hogar: { name: 'Hogar & Casa', icon: '<i class="fa-solid fa-house"></i>', badgeClass: 'badge-cat-hogar' },
  personal: { name: 'Desarrollo Personal', icon: '<i class="fa-solid fa-spa"></i>', badgeClass: 'badge-cat-personal' },
  experiencias: { name: 'Sueños & Viajes', icon: '<i class="fa-solid fa-plane-departure"></i>', badgeClass: 'badge-cat-experiencias' }
};

const PRIORITIES = {
  high: { label: 'Alta', badgeClass: 'priority-high', icon: '<i class="fa-solid fa-fire"></i>' },
  medium: { label: 'Media', badgeClass: 'priority-medium', icon: '<i class="fa-solid fa-star"></i>' },
  low: { label: 'Baja', badgeClass: 'priority-low', icon: '<i class="fa-solid fa-seedling"></i>' }
};

const TIMEFRAMES = {
  short: 'Corto Plazo (<3m)',
  medium: 'Mediano Plazo (3-12m)',
  long: 'Largo Plazo (>1a)'
};

const STATUS_LABELS = {
  in_progress: '<i class="fa-solid fa-bolt-lightning"></i> En Progreso',
  completed: '<i class="fa-solid fa-trophy"></i> Conquistada',
  paused: '<i class="fa-solid fa-pause"></i> Pausada',
  not_started: '<i class="fa-regular fa-clock"></i> Por Iniciar'
};

function escapeHTML(str) {
  if (!str) return '';
  return str.replace(/[&<>'"]/g, 
    tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag)
  );
}

function getGoalDaysOrCompletionBadge(goal, isCompleted) {
  if (isCompleted) {
    if (goal.targetDate) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const target = new Date(goal.targetDate + 'T00:00:00');
      const comp = goal.completedAt ? new Date(goal.completedAt) : today;
      comp.setHours(0, 0, 0, 0);
      const diffDays = Math.ceil((target - comp) / (1000 * 60 * 60 * 24));

      if (diffDays > 0) {
        return {
          text: `¡Lograda ${diffDays} día${diffDays > 1 ? 's' : ''} antes de tiempo!`,
          badgeClass: 'days-early-achievement',
          icon: '<i class="fa-solid fa-bolt-lightning"></i>',
          isEarly: true,
          diffDays
        };
      } else if (diffDays === 0) {
        return {
          text: '¡Conquistada justo a tiempo!',
          badgeClass: 'days-green',
          icon: '<i class="fa-solid fa-circle-check"></i>',
          isEarly: false
        };
      }
    }
    return {
      text: 'Meta Conquistada',
      badgeClass: 'days-green',
      icon: '<i class="fa-solid fa-trophy"></i>',
      isEarly: false
    };
  }

  // Si está en progreso o no completada
  if (!goal.targetDate) return { text: 'Sin fecha límite', badgeClass: 'days-amber', icon: '<i class="fa-regular fa-calendar"></i>', isEarly: false };

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(goal.targetDate + 'T00:00:00');
  const diffTime = target - today;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return { text: `Venció hace ${Math.abs(diffDays)}d`, badgeClass: 'days-red', icon: '<i class="fa-solid fa-circle-exclamation"></i>', isEarly: false };
  } else if (diffDays === 0) {
    return { text: '¡Vence hoy!', badgeClass: 'days-red', icon: '<i class="fa-solid fa-hourglass-end"></i>', isEarly: false };
  } else if (diffDays <= 15) {
    return { text: `Faltan ${diffDays} días`, badgeClass: 'days-amber', icon: '<i class="fa-regular fa-calendar-days"></i>', isEarly: false };
  } else {
    return { text: `Faltan ${diffDays} días`, badgeClass: 'days-green', icon: '<i class="fa-regular fa-calendar-days"></i>', isEarly: false };
  }
}

class Views {
  static renderStats(allGoals) {
    const total = allGoals.length;
    const completed = allGoals.filter(g => g.status === 'completed' || g.progress === 100).length;
    const active = allGoals.filter(g => g.status === 'in_progress' && g.progress < 100).length;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dueSoon = allGoals.filter(g => {
      if (!g.targetDate || g.status === 'completed' || g.progress === 100) return false;
      const target = new Date(g.targetDate + 'T00:00:00');
      const diffDays = Math.ceil((target - today) / (1000 * 60 * 60 * 24));
      return diffDays >= 0 && diffDays <= 30;
    }).length;

    const avgProgress = total === 0 ? 0 : Math.round(allGoals.reduce((sum, g) => sum + (g.progress || 0), 0) / total);

    // Actualizar KPIs
    const elTotal = document.getElementById('stat-total');
    const elActive = document.getElementById('stat-active');
    const elCompleted = document.getElementById('stat-completed');
    const elAvg = document.getElementById('stat-avg-progress');

    if (elTotal) elTotal.textContent = total;
    if (elActive) elActive.textContent = active;
    if (elCompleted) elCompleted.textContent = completed;
    if (elAvg) elAvg.textContent = `${avgProgress}%`;

    // Actualizar Badges de navegación
    const bAll = document.getElementById('badge-all');
    const bInProg = document.getElementById('badge-in-progress');
    const bComp = document.getElementById('badge-completed');
    const bDue = document.getElementById('badge-due-soon');

    if (bAll) bAll.textContent = total;
    if (bInProg) bInProg.textContent = active;
    if (bComp) bComp.textContent = completed;
    if (bDue) bDue.textContent = dueSoon;
  }

  static renderGoalCard(goal) {
    const cat = CATEGORIES[goal.category] || CATEGORIES.carrera;
    const prio = PRIORITIES[goal.priority] || PRIORITIES.medium;
    const isCompleted = goal.status === 'completed' || goal.progress === 100;
    const daysInfo = getGoalDaysOrCompletionBadge(goal, isCompleted);
    const milestones = goal.milestones || [];
    const doneMilestones = milestones.filter(m => m.done).length;

    return `
      <div class="goal-card ${isCompleted ? 'is-completed' : ''}" data-goal-id="${goal.id}">
        <!-- Header -->
        <div class="goal-card-header">
          <div class="goal-badges-row">
            <span class="badge-cat ${cat.badgeClass}">${cat.icon} <span>${cat.name}</span></span>
            <span class="badge-priority ${prio.badgeClass}">${prio.icon} <span>${prio.label}</span></span>
          </div>
          <div class="card-actions-menu">
            <button class="card-icon-btn btn-edit-goal" data-action="edit" data-id="${goal.id}" title="Editar Meta">
              <i class="fa-solid fa-pen-to-square"></i>
            </button>
            <button class="card-icon-btn btn-delete btn-delete-goal" data-action="delete" data-id="${goal.id}" title="Eliminar Meta">
              <i class="fa-solid fa-trash-can"></i>
            </button>
          </div>
        </div>

        <!-- Title & Motivation -->
        <h3 class="goal-title">${escapeHTML(goal.title)}</h3>
        ${goal.purpose ? `<div class="goal-purpose"><i class="fa-solid fa-lightbulb"></i> <span>${escapeHTML(goal.purpose)}</span></div>` : ''}

        <!-- Progress Section -->
        <div class="goal-progress-section">
          <div class="progress-info">
            <span>Progreso (${doneMilestones}/${milestones.length} hitos)</span>
            <span class="progress-pct">${goal.progress || 0}%</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill ${isCompleted ? 'fill-completed' : ''}" style="width: ${goal.progress || 0}%;"></div>
          </div>
        </div>

        <!-- Milestones list -->
        <div class="milestones-card-wrap">
          <div class="milestones-title-row">
            <span>Hitos de la Meta</span>
            <span class="badge-days-left ${daysInfo.badgeClass}">${daysInfo.icon} <span>${daysInfo.text}</span></span>
          </div>

          <div class="milestones-list">
            ${milestones.map(m => `
              <div class="milestone-item ${m.done ? 'is-done' : ''}" data-milestone-id="${m.id}">
                <div class="milestone-checkbox ${m.done ? 'checked' : ''}" data-action="toggle-milestone" data-goal-id="${goal.id}" data-milestone-id="${m.id}" title="${m.done ? 'Marcar como pendiente' : 'Marcar como cumplido'}">
                  ${m.done ? '<i class="fa-solid fa-check"></i>' : ''}
                </div>
                <span class="milestone-text">${escapeHTML(m.text)}</span>
                <button class="card-icon-btn btn-delete btn-xs" data-action="delete-milestone" data-goal-id="${goal.id}" data-milestone-id="${m.id}" title="Eliminar hito">
                  <i class="fa-solid fa-xmark"></i>
                </button>
              </div>
            `).join('')}
          </div>

          <!-- Quick Add Milestone Input -->
          <div class="quick-add-milestone">
            <input type="text" class="quick-add-input" placeholder="+ Agregar paso o hito..." data-goal-id="${goal.id}">
            <button class="btn btn-secondary btn-xs btn-submit-quick-milestone" data-goal-id="${goal.id}">
              <i class="fa-solid fa-plus"></i>
            </button>
          </div>
        </div>

        <!-- Call to Action Principal: Completar antes de tiempo -->
        <div class="goal-card-action-cta">
          ${!isCompleted ? `
            <button class="btn btn-emerald btn-block btn-mark-completed-cta" data-action="complete-goal" data-id="${goal.id}" title="¿Terminaste esta meta antes del tiempo estipulado? Haz clic aquí para darla por conquistada">
              <i class="fa-solid fa-circle-check"></i>
              <span>Marcar como Completada (Terminar antes)</span>
            </button>
          ` : `
            <div class="goal-completed-box">
              <div class="goal-completed-box-text">
                <i class="fa-solid fa-trophy"></i>
                <div>
                  <strong>¡Meta Conquistada al 100%!</strong>
                  ${daysInfo.isEarly ? `<span class="early-highlight">¡Cumplida ${daysInfo.diffDays} días antes de lo estipulado!</span>` : ''}
                </div>
              </div>
              <button class="btn btn-secondary btn-xs btn-reopen-goal" data-action="reopen-goal" data-id="${goal.id}" title="Reanudar o seguir agregando hitos">
                <i class="fa-solid fa-rotate-left"></i> Reabrir
              </button>
            </div>
          `}
        </div>

        <!-- Card Footer -->
        <div class="goal-card-footer">
          <span class="status-badge status-${goal.status || 'in_progress'}">
            ${STATUS_LABELS[goal.status] || STATUS_LABELS.in_progress}
          </span>
          <span>Plazo: ${TIMEFRAMES[goal.timeframe] || 'Mediano'}</span>
        </div>
      </div>
    `;
  }

  static renderGoalsList(goals, container, emptyContainer) {
    if (!goals || goals.length === 0) {
      container.innerHTML = '';
      if (emptyContainer) emptyContainer.style.display = 'block';
      return;
    }

    if (emptyContainer) emptyContainer.style.display = 'none';
    container.innerHTML = goals.map(g => this.renderGoalCard(g)).join('');
  }
}
