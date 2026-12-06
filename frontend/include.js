/* МОДУЛЬ ПОДКЛЮЧЕНИЯ КОМПОНЕНТОВ*/

async function loadComponent(elementId, filePath) {
  try {
    const container = document.getElementById(elementId);
    if (!container) return; // Если контейнера нет на странице, просто идем дальше

    const response = await fetch(filePath);
    if (!response.ok) {
      throw new Error(`Не удалось загрузить файл: ${filePath}`);
    }

    const htmlContent = await response.text();
    container.innerHTML = htmlContent;
    
  } catch (error) {
    console.error('Ошибка загрузки компонента:', error);
  }
}

// Запускаем подгрузку сразу для всех нужных блоков
async function initComponents() {
  await loadComponent('header-container', './components/header.html');
  await loadComponent('button_up-container', './components/button_up.html');
  await loadComponent('calculation-container', './components/calculation.html');
  await loadComponent('footer-container', './components/footer.html');
  await loadComponent('advantages', './components/advantages.html');
  
  // Небольшая микропауза, чтобы браузер успел отрендерить стили
  setTimeout(() => {
    document.body.classList.add('is-ready');
    
    // Сигнализируем остальным скриптам, что всё готово
    document.dispatchEvent(new CustomEvent('componentsLoaded'));
  }, 50);
}

// Вызываем инициализацию
initComponents();