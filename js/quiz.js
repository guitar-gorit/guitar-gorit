const quizModal = document.getElementById('quizModal');
const quizBox = document.getElementById('quizBox');
const quizContent = document.getElementById('quizContent');

let quizState = {
  step: 0, who: '', name: '', age: '', phone: '', messenger: '',
  selectedDay: '', selectedTime: '', selectedSlotId: null
};
// Порядок дней недели
const DAY_ORDER = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
const days = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

function openQuiz() {
  quizState = { step: 0, who: '', name: '', age: '', phone: '', messenger: '', selectedDay: '', selectedTime: '', selectedSlotId: null };
  quizModal.style.display = 'flex';
  renderStep();
}
function closeQuiz() {
  quizModal.style.display = 'none';
  quizContent.innerHTML = '';
}
function renderStep() {
  switch (quizState.step) {
    case 0: renderStep0(); break;
    case 1: renderStep1(); break;
    case 2: renderStep2(); break;
    case 3: renderStep3(); break;
    case 4: renderStep4(); break;
  }
}
function renderStep0() {
  quizContent.innerHTML = `
    <div class="quiz-step active">
      <h2>Пробное занятие</h2>
      <p>На пробном уроке мы:</p>
      <ol style="margin-left: 20px; margin-bottom: 20px;">
        <li>Проверим подключение, связь.</li>
        <li>Познакомимся.</li>
        <li>Изучим базовую информацию и некоторые навыки.</li>
        <li>Определимся с первой песней для изучения.</li>
      </ol>
      <div class="quiz-actions"><button class="btn-quiz-next" onclick="nextStep()">Дальше →</button></div>
    </div>`;
}
function renderStep1() {
  quizContent.innerHTML = `
    <div class="quiz-step active">
      <h2>Кто записывается?</h2>
      <div class="quiz-options">
        <label class="quiz-opt"><input type="radio" name="who" value="parent"> Я родитель</label>
        <label class="quiz-opt"><input type="radio" name="who" value="student"> Я ученик</label>
      </div>
      <div class="quiz-actions"><button class="btn-quiz-next" onclick="nextStep()" id="btnNext1" disabled>Дальше →</button></div>
    </div>`;
  document.querySelectorAll('input[name="who"]').forEach(radio => {
    radio.addEventListener('change', (e) => {
      quizState.who = e.target.value;
      document.querySelectorAll('.quiz-opt').forEach(opt => opt.classList.remove('selected'));
      e.target.parentElement.classList.add('selected');
      document.getElementById('btnNext1').disabled = false;
    });
  });
}

function renderStep2() {
  quizContent.innerHTML = `
    <div class="quiz-step active">
      <h2>Ваши контактные данные</h2>
      <div class="quiz-fields">
        <input type="text" id="qName" placeholder="Ваше имя">
        <input type="number" id="qAge" min="5" max="99" placeholder="Возраст ученика (например: 12)">
        <input type="tel" id="qPhone" placeholder="Телефон">
        <input type="text" id="qMessenger" placeholder="Ссылка на Max / Telegram (не обязательно)">
      </div>
      <div class="quiz-actions"><button class="btn-quiz-next" onclick="nextStep()" id="btnNext2" disabled>Дальше →</button></div>
    </div>`;
  const nameInput = document.getElementById('qName');
  const ageInput = document.getElementById('qAge');
  const phoneInput = document.getElementById('qPhone');
  const messInput = document.getElementById('qMessenger');
  const btnNext = document.getElementById('btnNext2');
  function checkFilled() { btnNext.disabled = !(nameInput.value.trim() && phoneInput.value.trim()); }
  [nameInput, ageInput, phoneInput, messInput].forEach(inp => {
    inp.addEventListener('input', () => {
      quizState.name = nameInput.value.trim();
      quizState.age = ageInput.value.trim();
      quizState.phone = phoneInput.value.trim();
      quizState.messenger = messInput.value.trim();
      checkFilled();
    });
  });
}

function renderStep3() {
  quizContent.innerHTML = `
    <div class="quiz-step active">
      <h2>Свободное время для первого пробного занятия</h2>
      <p style="font-size: 0.9rem; margin-bottom: 20px; color:#6b5b4a;">О постоянном расписании договариваемся лично с преподавателем.</p>
      <div class="quiz-slots">
        <div class="slot-day-list">
          ${days.map(d => `<button class="slot-day-btn ${d === quizState.selectedDay ? 'active' : ''}" data-day="${d}">${d}</button>`).join('')}
        </div>
        <div class="slot-time-list" id="timeList"></div>
      </div>
      <div class="quiz-actions" style="margin-top: 30px;"><button class="btn-quiz-next" onclick="confirmQuiz()" id="btnConfirm" disabled>Подтвердить запись</button></div>
    </div>`;
  document.querySelectorAll('.slot-day-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      quizState.selectedDay = btn.dataset.day;
      quizState.selectedTime = '';
      quizState.selectedSlotId = null;
      document.querySelectorAll('.slot-day-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      loadTimesForDay(quizState.selectedDay);
      document.getElementById('btnConfirm').disabled = true;
    });
  });
  if (!quizState.selectedDay) {
    quizState.selectedDay = days[0];
    document.querySelector(`.slot-day-btn[data-day="${days[0]}"]`).classList.add('active');
  }
  loadTimesForDay(days[0]);
}

function loadTimesForDay(day) {
  const timeList = document.getElementById('timeList');
  window.supabase.from('time_slots').select('*').eq('day', day).eq('hidden', 0).eq('status', 'free').order('time_text').then(({ data: slots, error }) => {
    if (error) { console.error(error); return; }
    timeList.innerHTML = (slots || []).map(s => `<button class="slot-time-btn ${quizState.selectedTime === s.time_text ? 'selected' : ''}" data-slot-id="${s.id}" data-time="${s.time_text}">${s.time_text}</button>`).join('');
    document.querySelectorAll('.slot-time-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        quizState.selectedTime = btn.dataset.time;
        quizState.selectedSlotId = btn.dataset.slotId;
        document.querySelectorAll('.slot-time-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        document.getElementById('btnConfirm').disabled = false;
      });
    });
  });
}

async function confirmQuiz() {
  if (!quizState.selectedSlotId) return;
  try {
    const { data, error } = await window.supabase.from('applications').insert({
      name: quizState.name,
      phone: quizState.phone,
      messenger_link: quizState.messenger,
      slot_id: parseInt(quizState.selectedSlotId),
      role: quizState.who,
      age: quizState.age ? parseInt(quizState.age) : null,
      status: 'new'
    }).select();
    if (error) throw error;
    await window.supabase.from('time_slots').update({ status: 'trial_request' }).eq('id', parseInt(quizState.selectedSlotId));
    renderStep4();
  } catch (e) {
    console.error(e);
    alert('Ошибка при записи. Попробуйте снова.');
  }
}

function renderStep4() {
  quizContent.innerHTML = `
    <div class="quiz-step active">
      <h2>Запись подтверждена ✓</h2>
      <p>Спасибо, ${quizState.name}! Мы записали вас на пробное занятие.</p>
      <p><strong>День:</strong> ${quizState.selectedDay} в <strong>${quizState.selectedTime}</strong></p>
      <div class="quiz-actions"><button class="btn-quiz-next" onclick="closeQuiz()">Закрыть</button></div>
    </div>`;
}

function nextStep() {
  if (quizState.step < 4) { quizState.step++; renderStep(); }
}