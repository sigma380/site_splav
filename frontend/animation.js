/* ==========================================================================
   ФИНАЛЬНЫЙ КРОССБРАУЗЕРНЫЙ СКРИПТ (ЖЕЛЕЗОБЕТОННЫЙ ДЛЯ FIREFOX И SAFARI)
   ========================================================================== */

// Ждем, пока скрипт импорта полностью вставит все компоненты на страницу
document.addEventListener('componentsLoaded', () => {
  // --- БЕСШОВНАЯ ПРОКРУТКА ПАРТНЕРОВ (ПЯТЕРНОЙ КЛОН ДЛЯ 32"+ ЭКРАНОВ) ---
  const partnersTrack = document.getElementById('partnersTrack');
  if (partnersTrack) {
    const originalContent = partnersTrack.innerHTML;
    partnersTrack.innerHTML = originalContent.repeat(5);

    const updatePartnerShift = () => {
      const shift = partnersTrack.scrollWidth / 5;
      partnersTrack.style.setProperty('--partner-shift', `-${shift}px`);
    };

    // Ждём загрузки картинок, чтобы scrollWidth посчитался по реальным размерам
    if (document.readyState === 'complete') {
      updatePartnerShift();
    } else {
      window.addEventListener('load', updatePartnerShift, { once: true });
    }

    updatePartnerShift();
    window.addEventListener('resize', updatePartnerShift);
  }

  // --- 1. ЛОГИКА ОРАНЖЕВОЙ КНОПКИ "ВВЕРХ" ---
  const scrollBtn = document.getElementById('scrollToTopBtn');
  const navBar = document.querySelector('.nav'); 

  if (scrollBtn) {
    window.addEventListener('scroll', () => {
      // Динамически берем высоту шапки, чтобы кнопка всплывала вовремя
      const triggerHeight = navBar ? navBar.offsetHeight : 150;
      
      if (window.scrollY > triggerHeight) {
        scrollBtn.classList.add('is-visible');
      } else {
        scrollBtn.classList.remove('is-visible');
      }
    });
  }

  // --- 2. ЛОГИКА БОКОВОГО МЕНЮ (ГЛОБАЛЬНЫЙ КРОССБРАУЗЕРНЫЙ ПЕРЕХВАТЧИК) ---
  const burgerBtn = document.querySelector('.burger-link');
  const sideMenu = document.getElementById('sideMenu');
  const menuOverlay = document.getElementById('menuOverlay');
  const closeMenuBtn = document.getElementById('closeMenuBtn');

  // Функция плавного открытия панели меню
  if (burgerBtn && sideMenu && menuOverlay) {
    burgerBtn.onclick = function(event) {
      if (event && event.preventDefault) {
        event.preventDefault();
      }
      sideMenu.classList.add('is-open');
      menuOverlay.classList.add('is-active');
      document.body.style.overflow = 'hidden'; // Запрещаем прокрутку сайта на фоне
      return false;
    };
  }

  // Функция плавного закрытия боковой шторки
  const closeMenu = () => {
    if (sideMenu && menuOverlay) {
      sideMenu.classList.remove('is-open');
      menuOverlay.classList.remove('is-active');
      document.body.style.overflow = ''; // Возвращаем скролл документу
    }
  };

  // Привязываем закрытие к клику на крестик и на темную маску фона
  if (closeMenuBtn) closeMenuBtn.onclick = closeMenu;
  if (menuOverlay) menuOverlay.onclick = closeMenu;


  // ⚡️ ГАРАНТИРОВАННОЕ АДАПТИВНОЕ ЗАКРЫТИЕ ПРИ КЛИКЕ НА ЛЮБУЮ ССЫЛКУ:
  window.addEventListener('click', (event) => {
    if (sideMenu && sideMenu.classList.contains('is-open')) {
      const clickedLink = event.target.closest('#sideMenu a');
      if (clickedLink && clickedLink !== closeMenuBtn) {
        closeMenu();
      }
    }
  });

  // --- 3. ИНТЕРАКТИВНОСТЬ ФОРМЫ ЗАЯВКИ И ЖЕСТКАЯ БЛОКИРОВКА БЕЗ ГАЛОЧКИ ---
  const fileInput = document.getElementById('fileInput');
  const dropzoneText = document.getElementById('dropzoneText');
  const submitOrderBtn = document.getElementById('submitOrderBtn');
  const consentCheckbox = document.getElementById('consentCheckbox');

  // Функция, которая мгновенно включает или выключает кнопку в зависимости от галочки
  const toggleSubmitButtonState = () => {
    if (consentCheckbox && submitOrderBtn) {
      if (consentCheckbox.checked) {
        submitOrderBtn.classList.remove('disabled'); // Возвращаем рыжий цвет и кликабельность
      } else {
        submitOrderBtn.classList.add('disabled');    // Включаем серый цвет и блокировку
      }
    }
  };

  // Запускаем проверку один раз при старте
  toggleSubmitButtonState();

  // Вешаем слушатель на галочку
  if (consentCheckbox) {
    consentCheckbox.addEventListener('change', toggleSubmitButtonState);
  }

  // Изменение надписи при выборе файлов на компьютере
  if (fileInput && dropzoneText) {
    fileInput.addEventListener('change', () => {
      if (fileInput.files.length > 0) {
        dropzoneText.innerText = fileInput.files.length === 1 
          ? `Выбран файл: ${fileInput.files[0].name}` 
          : `Выбрано файлов: ${fileInput.files.length}`;
        dropzoneText.style.color = '#b13f2b';
      } else {
        dropzoneText.innerText = 'Перетащите файлы сюда или выберите их на компьютере';
        dropzoneText.style.color = '#c4c4c4';
      }
    });
  }

  // Обработка отправки формы (отправка текста и файлов на бэкенд /api/send-order)
  if (submitOrderBtn) {
    submitOrderBtn.addEventListener('click', async (e) => {
      e.preventDefault();
      
      if (consentCheckbox && !consentCheckbox.checked) {
        alert('Пожалуйста, подтвердите согласие на обработку персональных данных.');
        return;
      }

      const formElement = document.querySelector('.calculation-form');
      if (!formElement) return;

      const formData = new FormData(formElement);
      const originalBtnText = submitOrderBtn.innerText;
      
      submitOrderBtn.innerText = 'Отправка...';
      submitOrderBtn.classList.add('disabled');

      try {
        const response = await fetch('/api/send-order', {
          method: 'POST',
          body: formData
        });

        const result = await response.json().catch(() => ({}));

        if (response.ok && (result.success !== false)) {
          alert('Заявка успешно отправлена! Мы свяжемся с вами в ближайшее время.');
          formElement.reset();
          if (dropzoneText) {
            dropzoneText.innerText = 'Перетащите файлы сюда или выберите их на компьютере';
            dropzoneText.style.color = '#c4c4c4';
          }
          toggleSubmitButtonState();
        } else {
          throw new Error(result.message || 'Ошибка сервера');
        }

      } catch (error) {
        console.error('Ошибка при отправке формы:', error);
        alert('Не удалось отправить заявку. Пожалуйста, попробуйте позже.');
        toggleSubmitButtonState();
      } finally {
        submitOrderBtn.innerText = originalBtnText;
        toggleSubmitButtonState();
      }
    });
  }

});