/* ============================================
   信息安全刷题 - 应用逻辑
   ============================================ */

// ==================== 状态管理 ====================
const state = {
    currentScreen: 'home',
    currentType: null,        // 'single_choice' | 'true_false' | 'random' | 'wrong'
    questions: [],            // 当前类型的题目数组
    currentIndex: 0,          // 当前题目索引
    selectedAnswer: null,     // 当前选中的答案 key
    confirmed: false,         // 是否已确认答案
    sessionCorrect: 0,        // 本次练习正确数
    sessionTotal: 0,          // 本次练习已答题数
    allData: null,            // 完整题库数据
    isSpecialMode: false,     // 随机刷题 / 错题回顾模式（不保存到 localStorage）
    wrongAnswers: [],         // 错题回顾时的题目集合（用于结果页"查看错题"）
};

// 题目配置
const TYPE_CONFIG = {
    single_choice: { title: '单选题', icon: '📝', total: 65 },
    true_false:    { title: '判断题', icon: '✅', total: 30 },
    short_answer:  { title: '简答题', icon: '📖', total: 22 },
};

// ==================== DOM 元素引用 ====================
const $ = (id) => document.getElementById(id);
const dom = {
    // 首页
    homeScreen:     $('home-screen'),
    resetBtn:       $('reset-btn'),
    randomBtn:      $('random-btn'),
    wrongBtn:       $('wrong-btn'),
    // 刷题页
    quizScreen:     $('quiz-screen'),
    btnBack:        $('btn-back'),
    quizTitle:      $('quiz-title'),
    quizCounter:    $('quiz-counter'),
    quizProgress:   $('quiz-progress'),
    questionNumber: $('question-number'),
    questionText:   $('question-text'),
    optionsList:    $('options-list'),
    btnConfirm:     $('btn-confirm'),
    explanationBox: $('explanation-box'),
    btnNext:        $('btn-next'),
    // 结果页
    resultScreen:   $('result-screen'),
    resultType:     $('result-type'),
    scoreCircle:    $('score-circle'),
    scoreValue:     $('score-value'),
    scoreDetail:    $('score-detail'),
    btnReview:      $('btn-review'),
    btnRetry:       $('btn-retry'),
    btnHome:        $('btn-home'),
    reviewSection:  $('review-section'),
    // 简答题页
    saScreen:       $('sa-screen'),
    btnSaBack:      $('btn-sa-back'),
    saList:         $('sa-list'),
};

// ==================== 初始化 ====================
async function initApp() {
    loadProgressUI();
    bindEvents();
    try {
        const res = await fetch('data/questions.json');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        state.allData = await res.json();
    } catch (err) {
        // 如果 fetch 失败（例如 file:// 协议），尝试用内联数据
        console.error('加载题库失败:', err);
        showError('题库加载失败，请确保通过 HTTP 服务器访问。\n' +
            '本地测试请运行：python -m http.server 8000');
    }
}

function showError(msg) {
    const homeMain = document.querySelector('.home-main');
    if (homeMain) {
        const errDiv = document.createElement('div');
        errDiv.className = 'error-box';
        errDiv.textContent = msg;
        homeMain.prepend(errDiv);
    }
}

// ==================== 事件绑定 ====================
function bindEvents() {
    // 首页卡片点击
    document.querySelectorAll('.category-card').forEach(card => {
        card.addEventListener('click', () => {
            const type = card.dataset.type;
            if (type === 'short_answer') {
                showShortAnswer();
            } else {
                startQuiz(type);
            }
        });
    });

    // 首页 - 重置
    dom.resetBtn.addEventListener('click', resetAllProgress);

    // 首页 - 随机刷题
    dom.randomBtn.addEventListener('click', startRandomQuiz);

    // 首页 - 查看错题
    dom.wrongBtn.addEventListener('click', startWrongReview);

    // 刷题页 - 返回
    dom.btnBack.addEventListener('click', () => {
        saveProgress();
        showScreen('home');
    });

    // 刷题页 - 确认答案
    dom.btnConfirm.addEventListener('click', confirmAnswer);

    // 刷题页 - 下一题
    dom.btnNext.addEventListener('click', nextQuestion);

    // 结果页
    dom.btnReview.addEventListener('click', showReview);
    dom.btnRetry.addEventListener('click', () => {
        if (state.currentType === 'random') startRandomQuiz();
        else if (state.currentType === 'wrong') startWrongReview();
        else startQuiz(state.currentType);
    });
    dom.btnHome.addEventListener('click', () => showScreen('home'));

    // 简答题 - 返回
    dom.btnSaBack.addEventListener('click', () => showScreen('home'));

    // 键盘快捷键
    document.addEventListener('keydown', handleKeyboard);
}

// ==================== 页面切换 ====================
function showScreen(name) {
    const screens = {
        home:   dom.homeScreen,
        quiz:   dom.quizScreen,
        result: dom.resultScreen,
        sa:     dom.saScreen,
    };

    Object.values(screens).forEach(s => s.classList.remove('active'));
    if (screens[name]) {
        screens[name].classList.add('active');
    }

    if (name === 'home') {
        loadProgressUI();
    }

    state.currentScreen = name;
    window.scrollTo({ top: 0, behavior: 'auto' });
}

// ==================== 首页进度更新 ====================
function loadProgressUI() {
    let totalWrong = 0;

    ['single_choice', 'true_false'].forEach(type => {
        const cfg = TYPE_CONFIG[type];
        const saved = loadProgress(type);
        const answered = saved.answeredCount || 0;
        const correct = saved.correctCount || 0;
        const pct = cfg.total > 0 ? Math.round((answered / cfg.total) * 100) : 0;

        // 统计错题数
        const wrongCount = countWrongQuestions(type);
        totalWrong += wrongCount;

        const fillEl = $(`progress-${type}`);
        const labelEl = $(`label-${type}`);

        if (fillEl) fillEl.style.width = pct + '%';
        if (labelEl) {
            let text = `已完成 ${answered}/${cfg.total}`;
            if (answered > 0) {
                text += ` · 正确 ${correct}`;
            }
            if (answered >= cfg.total) {
                text += ' ✓';
            }
            labelEl.textContent = text;
        }
    });

    // 更新错题按钮角标
    updateWrongBtnBadge(totalWrong);
}

// 更新错题按钮角标
function updateWrongBtnBadge(count) {
    const btn = dom.wrongBtn;
    if (!btn) return;

    // 移除旧的角标
    const oldBadge = btn.querySelector('.btn-badge');
    if (oldBadge) oldBadge.remove();

    btn.disabled = count === 0;

    if (count > 0) {
        const badge = document.createElement('span');
        badge.className = 'btn-badge';
        badge.textContent = count;
        btn.appendChild(badge);
    }
}

// 统计某类型错题数量
function countWrongQuestions(type) {
    if (!state.allData || !state.allData[type]) return 0;
    const saved = loadProgress(type);
    const answers = saved.answers || {};
    let count = 0;
    state.allData[type].forEach(q => {
        const userAns = answers[q.id];
        if (userAns != null && userAns !== q.correct) {
            count++;
        }
    });
    return count;
}

// ==================== 开始刷题 ====================
function startQuiz(type) {
    if (!state.allData) {
        showToast('题库尚未加载，请刷新页面');
        return;
    }

    state.currentType = type;
    state.questions = state.allData[type] || [];
    state.currentIndex = 0;
    state.selectedAnswer = null;
    state.confirmed = false;
    state.sessionCorrect = 0;
    state.sessionTotal = 0;
    state.isSpecialMode = false;
    state.wrongAnswers = [];

    // 恢复之前的进度（如果有的话）
    const saved = loadProgress(type);
    if (saved.questionIndex != null && saved.questionIndex < state.questions.length) {
        state.currentIndex = saved.questionIndex;
        state.sessionCorrect = saved.correctCount || 0;
        state.sessionTotal = saved.answeredCount || 0;

        // 如果上一题已确认，显示该题
        if (saved.confirmed) {
            state.selectedAnswer = saved.selectedAnswer;
            state.confirmed = true;
            renderQuestion();
            showAnswerResult();
            showScreen('quiz');
            return;
        }
        if (saved.selectedAnswer) {
            state.selectedAnswer = saved.selectedAnswer;
        }
    }

    renderQuestion();
    showScreen('quiz');
}

// ==================== 渲染题目 ====================
function renderQuestion() {
    const q = state.questions[state.currentIndex];
    if (!q) return;

    const total = state.questions.length;

    // 标题栏 - 特殊模式使用自定义标题
    let title;
    if (state.currentType === 'random') title = '🎲 随机刷题';
    else if (state.currentType === 'wrong') title = '📋 错题回顾';
    else title = TYPE_CONFIG[state.currentType]?.title || '';
    dom.quizTitle.textContent = title;
    dom.quizCounter.textContent = `${state.currentIndex + 1} / ${total}`;
    dom.quizProgress.style.width = ((state.currentIndex + 1) / total * 100) + '%';

    // 题号（混合模式下显示题型标签）
    const typeBadge = q._typeLabel
        ? `<span class="type-badge">${q._typeLabel}</span>`
        : '';
    dom.questionNumber.innerHTML = `${typeBadge}第 ${q.id} 题`;

    // 题干
    dom.questionText.textContent = q.question;

    // 选项
    dom.optionsList.innerHTML = '';
    q.options.forEach(opt => {
        const div = document.createElement('div');
        div.className = 'option-item';
        div.dataset.key = opt.key;

        // 如果已选中
        if (state.selectedAnswer === opt.key) {
            div.classList.add('selected');
        }
        // 如果已确认
        if (state.confirmed) {
            div.classList.add('disabled');
        }

        div.innerHTML = `
            <span class="option-key">${opt.key}</span>
            <span class="option-text">${escapeHtml(opt.text)}</span>
        `;

        if (!state.confirmed) {
            div.addEventListener('click', () => selectOption(opt.key));
        }

        dom.optionsList.appendChild(div);
    });

    // 按钮状态
    dom.btnConfirm.disabled = !state.selectedAnswer || state.confirmed;
    dom.btnConfirm.style.display = state.confirmed ? 'none' : 'block';
    dom.btnNext.style.display = state.confirmed ? 'block' : 'none';

    // 最后一题改按钮文字
    if (state.currentIndex >= total - 1) {
        dom.btnNext.textContent = '查看结果 🎯';
    } else {
        dom.btnNext.textContent = '下一题 →';
    }

    // 答案解析
    if (state.confirmed) {
        showAnswerResult();
    } else {
        dom.explanationBox.classList.remove('show');
        dom.explanationBox.innerHTML = '';
    }
}

// ==================== 选择选项 ====================
function selectOption(key) {
    if (state.confirmed) return;

    state.selectedAnswer = key;
    dom.btnConfirm.disabled = false;

    // 更新选项样式
    document.querySelectorAll('.option-item').forEach(el => {
        el.classList.toggle('selected', el.dataset.key === key);
    });

    saveProgress();
}

// ==================== 确认答案 ====================
function confirmAnswer() {
    if (!state.selectedAnswer || state.confirmed) return;

    state.confirmed = true;
    state.sessionTotal++;

    const q = state.questions[state.currentIndex];
    if (state.selectedAnswer === q.correct) {
        state.sessionCorrect++;
    }

    // 特殊模式下，记录本次答题结果到会话
    if (state.isSpecialMode) {
        state.wrongAnswers.push({
            question: q,
            userAnswer: state.selectedAnswer,
        });
    }

    showAnswerResult();
    saveProgress();

    // 隐藏确认按钮，显示下一题
    dom.btnConfirm.style.display = 'none';
    dom.btnNext.style.display = 'block';

    // 滚动到解析区域
    setTimeout(() => {
        dom.explanationBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 100);
}

// ==================== 显示答题结果 ====================
function showAnswerResult() {
    const q = state.questions[state.currentIndex];
    if (!q) return;

    const allOptions = document.querySelectorAll('.option-item');
    allOptions.forEach(el => {
        el.classList.add('disabled');
        const key = el.dataset.key;

        if (key === q.correct) {
            el.classList.add('correct-answer');
            el.classList.remove('selected');
            // 添加正确图标
            if (!el.querySelector('.option-result-icon')) {
                const icon = document.createElement('span');
                icon.className = 'option-result-icon';
                icon.textContent = '✓';
                el.appendChild(icon);
            }
        }

        if (key === state.selectedAnswer && key !== q.correct) {
            el.classList.add('wrong-answer');
            el.classList.remove('selected');
            // 添加错误图标
            if (!el.querySelector('.option-result-icon')) {
                const icon = document.createElement('span');
                icon.className = 'option-result-icon';
                icon.textContent = '✗';
                el.appendChild(icon);
            }
        }
    });

    // 显示解析
    if (q.explanation) {
        const isCorrect = state.selectedAnswer === q.correct;
        dom.explanationBox.innerHTML = `
            <div class="explanation-title">${isCorrect ? '✅ 回答正确' : '❌ 回答错误'} · 答案解析</div>
            <div class="explanation-content">${escapeHtml(q.explanation)}</div>
        `;
        dom.explanationBox.classList.add('show');
    }
}

// ==================== 下一题 ====================
function nextQuestion() {
    const total = state.questions.length;

    if (state.currentIndex >= total - 1) {
        showResult();
        return;
    }

    state.currentIndex++;
    state.selectedAnswer = null;
    state.confirmed = false;

    renderQuestion();
    saveProgress();

    // 滚动到顶部
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ==================== 显示结果 ====================
function showResult() {
    const total = state.questions.length;
    const correct = state.sessionCorrect;
    const wrong = state.sessionTotal - correct;
    const pct = state.sessionTotal > 0 ? Math.round((correct / state.sessionTotal) * 100) : 0;

    // 标题
    let title;
    if (state.currentType === 'random') title = '🎲 随机刷题';
    else if (state.currentType === 'wrong') title = '📋 错题回顾';
    else title = TYPE_CONFIG[state.currentType]?.title || '';
    dom.resultType.textContent = title;
    dom.scoreValue.textContent = pct;
    dom.scoreDetail.innerHTML = `
        共 <strong>${total}</strong> 题，已答 <strong>${state.sessionTotal}</strong> 题<br>
        正确 <strong style="color:var(--correct)">${correct}</strong> 题，
        错误 <strong style="color:var(--incorrect)">${wrong}</strong> 题
    `;

    // 更新分数圆环
    const deg = (pct / 100) * 360;
    dom.scoreCircle.style.background =
        `conic-gradient(var(--primary) ${deg}deg, #e0e7ff ${deg}deg)`;

    // 隐藏错题区域
    dom.reviewSection.innerHTML = '';
    dom.reviewSection.style.display = 'none';

    showScreen('result');
}

// ==================== 查看错题 ====================
function showReview() {
    const wrongQuestions = [];
    const correctQuestions = [];

    if (state.isSpecialMode) {
        // 特殊模式：使用会话中记录的答案
        state.wrongAnswers.forEach(item => {
            if (item.userAnswer !== item.question.correct) {
                wrongQuestions.push(item);
            } else {
                correctQuestions.push(item);
            }
        });
    } else {
        // 普通模式：从 localStorage 读取
        state.questions.forEach((q, idx) => {
            const saved = loadProgress(state.currentType);
            const answers = saved.answers || {};
            const userAns = answers[q.id];
            if (userAns != null) {
                const entry = { question: q, userAnswer: userAns };
                if (userAns !== q.correct) {
                    wrongQuestions.push(entry);
                } else {
                    correctQuestions.push(entry);
                }
            }
        });
    }

    let html = '';

    if (wrongQuestions.length > 0) {
        html += '<h3 class="review-title">❌ 错题回顾 (' + wrongQuestions.length + '题)</h3>';
        wrongQuestions.forEach(item => {
            html += buildReviewCard(item, false);
        });
    }

    if (wrongQuestions.length === 0 && correctQuestions.length > 0) {
        html += '<h3 class="review-title">🎉 全部正确！</h3>';
    }

    dom.reviewSection.innerHTML = html;
    dom.reviewSection.style.display = 'block';

    // 滚动到错题区域
    setTimeout(() => {
        dom.reviewSection.scrollIntoView({ behavior: 'smooth' });
    }, 100);
}

function buildReviewCard(item, isCorrect) {
    const q = item.question;
    const userOpt = q.options.find(o => o.key === item.userAnswer);
    const correctOpt = q.options.find(o => o.key === q.correct);

    const cardClass = isCorrect ? 'review-card review-correct' : 'review-card';

    let answerHtml = '';
    if (item.userAnswer === q.correct) {
        answerHtml = `<span class="the-correct">你的答案：${q.correct}. ${escapeHtml(correctOpt?.text || '')}</span>`;
    } else {
        answerHtml = `
            <span class="your-wrong">你的答案：${item.userAnswer}. ${escapeHtml(userOpt?.text || '')}</span><br>
            <span class="the-correct">正确答案：${q.correct}. ${escapeHtml(correctOpt?.text || '')}</span>
        `;
    }

    return `
        <div class="${cardClass}">
            <div class="review-question">${q.id}. ${escapeHtml(q.question)}</div>
            <div class="review-answers">${answerHtml}</div>
            ${q.explanation ? `<div class="review-explanation">💡 ${escapeHtml(q.explanation)}</div>` : ''}
        </div>
    `;
}

// ==================== 随机刷题 ====================
function startRandomQuiz() {
    if (!state.allData) {
        showToast('题库尚未加载，请刷新页面');
        return;
    }

    const all = [
        ...(state.allData.single_choice || []).map(q => ({ ...q, _typeLabel: '单选' })),
        ...(state.allData.true_false || []).map(q => ({ ...q, _typeLabel: '判断' })),
    ];

    if (all.length === 0) {
        showToast('暂无可练习的题目');
        return;
    }

    shuffleArray(all);

    state.currentType = 'random';
    state.questions = all;
    state.currentIndex = 0;
    state.selectedAnswer = null;
    state.confirmed = false;
    state.sessionCorrect = 0;
    state.sessionTotal = 0;
    state.isSpecialMode = true;
    state.wrongAnswers = [];

    renderQuestion();
    showScreen('quiz');
}

// ==================== 错题回顾（刷题模式） ====================
function startWrongReview() {
    if (!state.allData) {
        showToast('题库尚未加载，请刷新页面');
        return;
    }

    const wrongList = [];

    ['single_choice', 'true_false'].forEach(type => {
        const typeLabel = type === 'single_choice' ? '单选' : '判断';
        const saved = loadProgress(type);
        const answers = saved.answers || {};
        (state.allData[type] || []).forEach(q => {
            const userAns = answers[q.id];
            if (userAns != null && userAns !== q.correct) {
                wrongList.push({ ...q, _typeLabel: typeLabel });
            }
        });
    });

    if (wrongList.length === 0) {
        showToast('🎉 暂无错题，继续加油！');
        return;
    }

    shuffleArray(wrongList);

    state.currentType = 'wrong';
    state.questions = wrongList;
    state.currentIndex = 0;
    state.selectedAnswer = null;
    state.confirmed = false;
    state.sessionCorrect = 0;
    state.sessionTotal = 0;
    state.isSpecialMode = true;
    state.wrongAnswers = [];

    renderQuestion();
    showScreen('quiz');
}

// Fisher-Yates 洗牌
function shuffleArray(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
}

// ==================== 简答题模式 ====================
function showShortAnswer() {
    if (!state.allData) {
        showToast('题库尚未加载，请刷新页面');
        return;
    }

    const questions = state.allData.short_answer || [];
    let html = '';

    questions.forEach((q, idx) => {
        html += `
            <div class="sa-card">
                <div class="sa-card-header">
                    <span class="sa-number">${q.id}</span>
                    <div class="sa-question">${escapeHtml(q.question)}</div>
                </div>
                <div class="sa-answer-label">📌 标准答案</div>
                <div class="sa-answer-content">${formatAnswer(q.answer)}</div>
            </div>
        `;
    });

    dom.saList.innerHTML = html;
    showScreen('sa');
}

// ==================== 进度存储 ====================
function saveProgress() {
    if (!state.currentType) return;
    // 特殊模式（随机刷题/错题回顾）不保存进度
    if (state.isSpecialMode) return;

    const key = `quiz_progress_${state.currentType}`;
    const saved = loadProgress(state.currentType);

    // 记录每题的答案
    const answers = saved.answers || {};
    if (state.confirmed && state.selectedAnswer) {
        const q = state.questions[state.currentIndex];
        answers[q.id] = state.selectedAnswer;
    }

    const data = {
        questionIndex: state.currentIndex,
        selectedAnswer: state.selectedAnswer,
        confirmed: state.confirmed,
        answeredCount: state.sessionTotal,
        correctCount: state.sessionCorrect,
        answers: answers,
    };

    try {
        localStorage.setItem(key, JSON.stringify(data));
    } catch (e) {
        // 忽略存储错误
    }
}

function loadProgress(type) {
    try {
        const raw = localStorage.getItem(`quiz_progress_${type}`);
        return raw ? JSON.parse(raw) : {};
    } catch (e) {
        return {};
    }
}

function resetAllProgress() {
    if (!confirm('确定要重置所有做题记录吗？\n此操作不可撤销。')) return;

    ['single_choice', 'true_false'].forEach(type => {
        localStorage.removeItem(`quiz_progress_${type}`);
    });

    loadProgressUI();
    showToast('✅ 做题记录已重置');
}

// ==================== 键盘快捷键 ====================
function handleKeyboard(e) {
    if (state.currentScreen !== 'quiz') return;

    switch (e.key) {
        case '1': case 'a': case 'A':
            selectOption('A');
            break;
        case '2': case 'b': case 'B':
            selectOption('B');
            break;
        case '3': case 'c': case 'C': {
            const curQ = state.questions[state.currentIndex];
            if (curQ && curQ.options.some(o => o.key === 'C')) selectOption('C');
            break;
        }
        case '4': case 'd': case 'D': {
            const curQ = state.questions[state.currentIndex];
            if (curQ && curQ.options.some(o => o.key === 'D')) selectOption('D');
            break;
        }
        case 'Enter':
            if (!state.confirmed && state.selectedAnswer) {
                confirmAnswer();
            } else if (state.confirmed) {
                nextQuestion();
            }
            break;
        case 'ArrowLeft':
            if (state.currentIndex > 0 && !state.confirmed) {
                // 上一题（仅在未确认时）
                state.currentIndex--;
                state.selectedAnswer = null;
                state.confirmed = false;
                const prevSaved = loadProgress(state.currentType);
                if (prevSaved.answers && prevSaved.answers[state.questions[state.currentIndex].id]) {
                    // 如果之前已答过，恢复状态
                }
                renderQuestion();
            }
            break;
    }
}

// ==================== 工具函数 ====================
function escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function formatAnswer(text) {
    if (!text) return '';
    // 将纯文本格式化：保留换行，转义 HTML
    return escapeHtml(text)
        .replace(/\n/g, '<br>')
        .replace(/\s{2,}/g, function(match) {
            return match.replace(/ /g, '&nbsp;');
        });
}

function showToast(msg) {
    // 移除已有的 toast
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = msg;
    document.body.appendChild(toast);

    // 触发动画
    requestAnimationFrame(() => {
        toast.classList.add('show');
    });

    // 3 秒后消失
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 2500);
}

// ==================== 启动 ====================
document.addEventListener('DOMContentLoaded', initApp);
