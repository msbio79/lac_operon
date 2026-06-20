/**
 * 젖당 오페론 시뮬레이터 - script.js (4차 수정본)
 * 고등학교 과학 수업용 맞춤형 고해상도 교육용 시뮬레이션 엔진
 */

// ==========================================================================
// 1. 글로벌 상태 및 상수 정의
// ==========================================================================
const state = {
    // 환경 조건
    glucose: true,    // 포도당 유무
    lactose: false,   // 젖당 유무
    
    // 시뮬레이션 흐름 제어
    currentStep: 1,   // 1 ~ 6단계
    previousStep: 1,
    maxSteps: 6,
    isPlaying: false,
    isAutoAdvance: false,
    playSpeed: 1.0,   // 0.5x, 1x, 1.5x, 2x
    lastTime: 0,
    animTime: 0,
    
    // 뷰포트 (줌 & 패닝)
    transform: {
        x: 0,
        y: 0,
        scale: 1.0
    },
    isDark: false
};

// 단계별 텍스트 설명 정보
const STEP_INFO = {
    1: {
        title: "1단계: 시뮬레이션 환경 설정 & DNA 구조",
        desc: "왼쪽 메뉴에서 포도당과 젖당의 상태를 설정해보세요. 화면 중앙에는 젖당 오페론을 조절하는 DNA 가닥이 펼쳐져 있습니다. [조절유전자] - [프로모터] - [작동부위] - [구조유전자]의 구성을 확인하세요."
    },
    2: {
        title: "2단계: 조절유전자 전사 및 억제 단백질 합성",
        desc: "조절유전자(lacI)가 항상 발현되어 억제 단백질이 합성됩니다. 억제 단백질이 DNA 조절유전자 부위에서 직접 합성되어 세포질로 내려오는 모습을 관찰해보세요."
    },
    3: {
        title: "3단계: 억제 단백질의 젖당 감지 및 작동부위 결합",
        desc: "젖당이 있으면 이당류 구조의 젖당이 억제 단백질에 결합해 구조를 변형시킵니다. 젖당이 없으면 활성화된 억제 단백질이 작동부위(O)에 단단히 달라붙어 중합효소의 길목을 차단합니다."
    },
    4: {
        title: "4단계: 포도당 농도 감지 (cAMP 및 CAP 결합)",
        desc: "포도당이 없으면 세포 내 cAMP 농도가 올라가 CAP 단백질과 결합하여 프로모터의 CAP 부위에 부착되어 전사를 도울 준비를 합니다. 포도당이 있으면 cAMP 농도가 낮아 CAP이 결합하지 못합니다."
    },
    5: {
        title: "5단계: RNA 중합효소의 프로모터 결합",
        desc: "RNA 중합효소가 프로모터(P)에 접근합니다. 작동부위(O)에 억제 단백질이 버티고 있다면 중합효소는 프로모터에 아예 결합하지 못하고 세포질에 둥둥 떠돌게 됩니다."
    },
    6: {
        title: "6단계: 전사 진행 및 젖당 분해 효소 발현 결과",
        desc: "최종 유전자 전사 결과를 관찰합니다. 포도당이 없고 젖당이 풍부해 억제 단백질이 떨어져 있을 때만 대량의 전사가 일어나 구조유전자(lacZ)부터 젖당 분해 효소들이 번역되어 나옵니다."
    }
};

// Canvas 논리 좌표 기준 설정
const BASE_WIDTH = 1450;
const BASE_HEIGHT = 700;

// DNA 파트별 좌표 설정
const DNA_Y = 280;
const DNA_PARTS = {
    rGene: { start: 50, end: 230, color: "#3b82f6", label: "조절유전자 (lacI)" },
    capSite: { start: 250, end: 350, color: "#8b5cf6", label: "CAP 결합부위" },
    promoter: { start: 370, end: 480, color: "#10b981", label: "프로모터 (P)" },
    operator: { start: 480, end: 570, color: "#f59e0b", label: "작동부위 (O)" },
    lacZ: { start: 590, end: 760, color: "#ec4899", label: "lacZ (β-갈락토시데이스)" },
    lacY: { start: 780, end: 930, color: "#ec4899", label: "lacY (투과효소)" },
    lacA: { start: 950, end: 1100, color: "#ec4899", label: "lacA (아세틸기전이효소)" }
};

// ==========================================================================
// 2. 분자(Molecule) 클래스 및 시뮬레이션 구성원 정의
// ==========================================================================

function lerp(start, end, amt) {
    return (1 - amt) * start + amt * end;
}

function drawHexagon(ctx, x, y, r, color) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
        let angle = (i * Math.PI) / 3;
        let hx = x + Math.cos(angle) * r;
        let hy = y + Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
}

// 기본 분자 클래스 (포도당 등)
class Molecule {
    constructor(x, y, radius, color) {
        this.x = x;
        this.y = y;
        this.targetX = x;
        this.targetY = y;
        this.radius = radius;
        this.color = color;
        this.vx = 0;
        this.vy = 0;
        this.wiggleAmount = 0.5;
    }

    update(speed, isPlaying) {
        if (isPlaying) {
            this.x = lerp(this.x, this.targetX, 0.06 * speed);
            this.y = lerp(this.y, this.targetY, 0.06 * speed);
            
            this.x += (Math.random() - 0.5) * this.wiggleAmount;
            this.y += (Math.random() - 0.5) * this.wiggleAmount;
        }
        // 일시정지 중에는 target으로의 보간 및 wiggle을 전부 멈추어 그 자리에 완전 고정
    }

    draw(ctx) {
        ctx.save();
        ctx.shadowBlur = state.isDark ? 10 : 3;
        ctx.shadowColor = this.color;
        
        drawHexagon(ctx, this.x, this.y, this.radius, this.color);
        
        ctx.fillStyle = "#070a13";
        ctx.font = "bold 8px 'Noto Sans KR', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("포도당", this.x, this.y);
        
        ctx.restore();
    }
}

// 젖당 분자
class LactoseMolecule extends Molecule {
    constructor(x, y) {
        super(x, y, 12, "#ec4899");
        this.isSplit = false;
        this.isAllolactose = false;
        this.galactoseX = x;
        this.galactoseY = y;
    }

    update(speed, isPlaying) {
        if (isPlaying) {
            if (this.isSplit) {
                // 분해되어 날아가는 속도를 크게 늦춤 (0.06 -> 0.015)
                this.x = lerp(this.x, this.targetX - 35, 0.015 * speed);
                this.y = lerp(this.y, this.targetY - 20, 0.015 * speed);
                this.galactoseX = lerp(this.galactoseX, this.targetX + 35, 0.015 * speed);
                this.galactoseY = lerp(this.galactoseY, this.targetY + 20, 0.015 * speed);
            } else {
                // 효소에 다가가는 속도도 늦춤 (0.06 -> 0.025)
                this.x = lerp(this.x, this.targetX, 0.025 * speed);
                this.y = lerp(this.y, this.targetY, 0.025 * speed);
                
                // 자연스러운 흔들림(Wiggle) 효과 유지
                this.x += Math.sin(Date.now() / 300 + this.x) * 0.5 * speed;
                this.y += Math.cos(Date.now() / 300 + this.y) * 0.5 * speed;
                
                this.galactoseX = this.x;
                this.galactoseY = this.y;
            }
        }
    }

    draw(ctx) {
        ctx.save();
        ctx.shadowBlur = state.isDark ? 10 : 3;
        ctx.shadowColor = "#ec4899";
        
        if (!this.isSplit) {
            const pX = this.x - 8;
            const gX = this.x + 8;
            
            ctx.beginPath();
            ctx.moveTo(pX, this.y);
            ctx.lineTo(gX, this.y);
            ctx.strokeStyle = state.isDark ? "#ffffff" : "#475569";
            ctx.lineWidth = 3;
            ctx.stroke();
            
            drawHexagon(ctx, pX, this.y, 9, "#fbbf24");
            drawHexagon(ctx, gX, this.y, 9, "#a855f7");
            
            ctx.fillStyle = "#ffffff";
            ctx.font = this.isAllolactose ? "bold 7px 'Noto Sans KR', sans-serif" : "bold 10px 'Noto Sans KR', sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(this.isAllolactose ? "올로락토오스" : "젖당", this.x, this.y - 14);
        } else {
            drawHexagon(ctx, this.x, this.y, 11, "#fbbf24");
            ctx.fillStyle = "#0f172a";
            ctx.font = "bold 7px 'Noto Sans KR', sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("포도당", this.x, this.y);
            
            drawHexagon(ctx, this.galactoseX, this.galactoseY, 11, "#a855f7");
            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 7px 'Noto Sans KR', sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("갈락토스", this.galactoseX, this.galactoseY);
        }
        ctx.restore();
    }
}

// 억제 단백질
class RepressorProtein {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.targetX = x;
        this.targetY = y;
        this.scale = 1.8;
        this.hasLactose = false;
        this.color = "#f97316";
        this.radius = 35; // 물리 충돌 처리를 위한 반지름 속성 추가
    }

    update(speed, isPlaying) {
        if (isPlaying) {
            this.x = lerp(this.x, this.targetX, 0.06 * speed);
            this.y = lerp(this.y, this.targetY, 0.06 * speed);
            
            this.x += Math.sin(Date.now() / 400) * 0.3;
            this.y += Math.cos(Date.now() / 500) * 0.3;
        }

        if (this.hasLactose) {
            this.color = "#e11d48";
            this.scale = 1.4;
        } else {
            this.color = "#f97316";
            this.scale = 2.0;
        }
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        
        // 형태 드로잉 (크기 스케일 적용)
        ctx.save();
        ctx.scale(this.scale, this.scale);
        
        ctx.shadowBlur = state.isDark ? 15 : 5;
        ctx.shadowColor = this.color;
        ctx.fillStyle = this.color;
        
        ctx.beginPath();
        if (!this.hasLactose) {
            // 활성 상태: DNA에 단단히 결합할 수 있는 각진 형태 (크기 확장)
            ctx.roundRect(-26, -12, 52, 28, 4); // 중심 몸통
            ctx.roundRect(-18, -22, 12, 14, 2); // DNA 결합 부위 1
            ctx.roundRect(6, -22, 12, 14, 2);  // DNA 결합 부위 2
            ctx.fill();
        } else {
            // 비활성 상태: 젖당 결합으로 구조가 완전히 변형되어 둥글고 퍼진 형태
            ctx.arc(-20, 0, 18, 0, Math.PI * 2);
            ctx.moveTo(20 + 18, 0);
            ctx.arc(20, 0, 18, 0, Math.PI * 2);
            ctx.moveTo(0 + 16, -10);
            ctx.arc(0, -10, 16, 0, Math.PI * 2);
            ctx.moveTo(0 + 20, 12);
            ctx.arc(0, 12, 20, 0, Math.PI * 2);
            ctx.fill();

            // DNA 결합 부위가 무너져 기능을 잃었음을 표시
            ctx.fillStyle = state.isDark ? "rgba(255, 255, 255, 0.25)" : "rgba(30, 41, 59, 0.25)";
            ctx.beginPath();
            ctx.ellipse(0, -16, 12, 4, 0, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore(); // 형태에만 적용된 scale 및 shadow 해제

        // 텍스트 출력 (스케일 미적용 - 다른 요소들과 일정한 크기 유지)
        if (!this.hasLactose) {
            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 11px Noto Sans KR";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("억제 단백질", 0, -2);
        } else {
            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 11px Noto Sans KR";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("억제 단백질", 0, -10);
            ctx.font = "bold 9px Noto Sans KR";
            ctx.fillText("(구조 변형)", 0, 2);
        }
        ctx.restore();
    }
}

// CAP 단백질
class CapProtein {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.targetX = x;
        this.targetY = y;
        this.hasCamp = false;
        this.color = "#6366f1";
        this.radius = 24;
    }

    update(speed, isPlaying) {
        if (isPlaying) {
            this.x = lerp(this.x, this.targetX, 0.06 * speed);
            this.y = lerp(this.y, this.targetY, 0.06 * speed);
        }
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.shadowBlur = state.isDark ? 12 : 4;
        ctx.shadowColor = this.color;
        
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = state.isDark ? "#0f172a" : "#f1f5f9";
        ctx.beginPath();
        ctx.arc(0, -12, 10, 0, Math.PI * 2);
        ctx.fill();

        if (this.hasCamp) {
            ctx.fillStyle = "#fbbf24";
            ctx.beginPath();
            ctx.arc(0, -12, 8, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.fillStyle = "#0f172a";
            ctx.font = "bold 9px Outfit";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("cAMP", 0, -12);
        }

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 12px Outfit";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("CAP", 0, 8);
        ctx.restore();
    }
}

// RNA 중합효소 (RNA Polymerase)
class RnaPolymerase {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.targetX = x;
        this.targetY = y;
        this.color = "rgba(16, 185, 129, 0.85)";
        this.width = 110;
        this.height = 75;
        this.radius = 48; // 충돌용 반지름 설정
        this.isTranscribing = false;
        this.isBlocked = false;
    }

    update(speed, isPlaying) {
        if (isPlaying) {
            // 전사 중일 때는 이동 속도를 매우 느리게(0.015) 변경하여 전사 과정을 천천히 보여줌
            const currentSpeed = this.isTranscribing ? 0.015 : 0.05;
            this.x = lerp(this.x, this.targetX, currentSpeed * speed);
            this.y = lerp(this.y, this.targetY, currentSpeed * speed);
        }
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.shadowBlur = state.isDark ? 20 : 8;
        ctx.shadowColor = "#10b981";
        
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.roundRect(-this.width / 2, -this.height / 2, this.width, this.height, 24);
        ctx.fill();

        if (this.isTranscribing) {
            ctx.strokeStyle = "#34d399";
            ctx.lineWidth = 3;
            ctx.stroke();
        }

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 14px Outfit";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("RNA 중합효소", 0, 0);
        ctx.restore();
    }
}

// 효소 단백질
class EnzymeMolecule {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.type = type;
        
        switch (type) {
            case 'Z':
                this.targetX = 675;
                this.targetY = 480;
                this.color = "#06b6d4";
                this.label = "β-갈락토시데이스";
                this.radius = 28;
                break;
            case 'Y':
                this.targetX = 855;
                this.targetY = 480;
                this.color = "#8b5cf6";
                this.label = "투과효소";
                this.radius = 26;
                break;
            case 'A':
                this.targetX = 1025;
                this.targetY = 480;
                this.color = "#84cc16";
                this.label = "아세틸기전이효소";
                this.radius = 25;
                break;
        }
    }

    update(speed, isPlaying) {
        if (isPlaying) {
            // 효소가 만들어져서 배치되는 과정을 천천히 보여주기 위해 속도를 낮춤 (0.05 -> 0.015)
            this.x = lerp(this.x, this.targetX, 0.015 * speed);
            this.y = lerp(this.y, this.targetY, 0.015 * speed);
        }
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.shadowBlur = state.isDark ? 15 : 6;
        ctx.shadowColor = this.color;
        ctx.fillStyle = this.color;

        if (this.type === 'Z') {
            ctx.beginPath();
            ctx.arc(0, 0, this.radius, 0.25 * Math.PI, 1.75 * Math.PI);
            ctx.lineTo(0, -6);
            ctx.lineTo(-12, 0);
            ctx.lineTo(0, 6);
            ctx.closePath();
            ctx.fill();
        } else if (this.type === 'Y') {
            ctx.beginPath();
            ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.fillStyle = state.isDark ? "#070a13" : "#f8fafc";
            ctx.beginPath();
            ctx.arc(0, 0, 11, 0, Math.PI * 2);
            ctx.fill();
        } else {
            ctx.beginPath();
            ctx.moveTo(0, -this.radius);
            ctx.lineTo(this.radius, this.radius * 0.7);
            ctx.lineTo(-this.radius, this.radius * 0.7);
            ctx.closePath();
            ctx.fill();
        }

        ctx.fillStyle = state.isDark ? "#ffffff" : "#0f172a";
        ctx.font = "bold 12px Noto Sans KR";
        ctx.textAlign = "center";
        ctx.fillText(this.label, 0, this.radius + 18);
        ctx.restore();
    }
}

// mRNA 전사체
class MrnaStrand {
    constructor(startX, startY) {
        this.points = [{ x: startX, y: startY }];
        this.isDone = false;
        this.color = "#ef4444";
    }

    addPoint(x, y) {
        this.points.push({ x, y });
    }

    draw(ctx) {
        if (this.points.length < 2) return;
        
        ctx.save();
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 6; // 선 두께를 살짝 두껍게
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.shadowBlur = state.isDark ? 10 : 3;
        ctx.shadowColor = this.color;

        ctx.beginPath();
        ctx.moveTo(this.points[0].x, this.points[0].y);
        for (let i = 1; i < this.points.length; i++) {
            const p = this.points[i];
            ctx.lineTo(p.x, p.y); // 물결 효과 제거하고 곧은 선으로 그림
        }
        ctx.stroke();
        
        ctx.restore();
    }
}

// ==========================================================================
// 3. 시뮬레이션 매니저 (핵심 논리 & 엔티티 제어)
// ==========================================================================
class OperonSimulator {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext("2d");
        
        this.resize();
        window.addEventListener("resize", () => this.resize());

        // 시뮬레이션 객체 리스트
        this.repressor = null;
        this.cap = null;
        this.polymerase = null;
        this.lactoseMolecules = [];
        this.glucoseMolecules = [];
        this.enzymes = [];
        this.mrna = null;
        
        this.initInteraction();
        this.resetSimulation(false); // 처음에는 zoomFit 하도록 false 전달
    }

    resize() {
        const rect = this.canvas.parentElement.getBoundingClientRect();
        this.canvas.width = rect.width * window.devicePixelRatio;
        this.canvas.height = rect.height * window.devicePixelRatio;
        this.ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    }

    // 피드백 반영: 포도당, 젖당 유무 토글 등 리셋 시 현재 줌/위치 보존을 위한 preserveTransform 옵션 지원
    resetSimulation(preserveTransform = false) {
        this.repressor = new RepressorProtein(140, 100);
        this.cap = new CapProtein(300, 100);
        this.polymerase = new RnaPolymerase(200, 150);
        this.mrna = null;
        
        this.lactoseMolecules = [];
        this.glucoseMolecules = [];
        this.enzymes = [];

        // 젖당 분자 임의 배치 (정렬된 상태로 변경)
        if (state.lactose) {
            for (let i = 0; i < 9; i++) {
                this.lactoseMolecules.push(new LactoseMolecule(
                    100 + (i % 5) * 100,
                    440 + Math.floor(i / 5) * 60
                ));
            }
        }

        // 포도당 분자 임의 배치 (정렬된 상태로 변경)
        if (state.glucose) {
            for (let i = 0; i < 9; i++) {
                this.glucoseMolecules.push(new Molecule(
                    100 + (i % 5) * 100,
                    560 + Math.floor(i / 5) * 60,
                    12,
                    "#fbbf24"
                ));
            }
        }

        // preserveTransform이 false(초기 시작 및 초기화 버튼 클릭)일 때만 화면 맞춤 수행
        if (!preserveTransform) {
            this.zoomFit();
        }
        this.updateUI();
    }

    // 단계(Step)에 맞춰 객체의 Target 좌표들 재설정
    updateStepLogic() {
        const step = state.currentStep;

        // 이전 단계로 되감기 시 역방향 초기화 처리
        if (step < 6) {
            this.mrna = null;
            this.enzymes = [];
            this.lactoseMolecules.forEach((l, idx) => {
                if (idx !== 0 || step < 3) {
                    l.isSplit = false;
                    // 부유 상태로 복귀 (정렬 위치 유지)
                    l.targetX = 100 + (idx % 5) * 100;
                    l.targetY = 440 + Math.floor(idx / 5) * 60;
                }
            });
        }
        if (step < 3) {
            this.repressor.hasLactose = false;
        }

        if (step === 1) {
            this.repressor.targetX = 140;
            this.repressor.targetY = 100;
            this.repressor.hasLactose = false;
            
            this.cap.targetX = 300;
            this.cap.targetY = 100;
            
            this.polymerase.targetX = 200;
            this.polymerase.targetY = 150;
        }
        
        if (step === 2) {
            if (state.previousStep === 1) {
                this.repressor.x = 140;
                this.repressor.y = 280;
            }
            this.repressor.targetX = 140;
            this.repressor.targetY = 160;
            this.repressor.hasLactose = false;
            
            this.cap.targetX = 300;
            this.cap.targetY = 100;
            this.polymerase.targetX = 200;
            this.polymerase.targetY = 150;
        }

        if (step >= 3) {
            if (state.lactose) {
                if (this.lactoseMolecules.length > 0) {
                    if (this.repressor.hasLactose) {
                        this.repressor.targetX = 525;
                        this.repressor.targetY = 140;
                    } else {
                        // 세포질 중간에서 젖당과 만날 준비
                        this.repressor.targetX = 300;
                        this.repressor.targetY = 350;
                    }
                    // 젖당 분자는 억제 단백질의 아랫쪽 결합 Cleft(y + 24)를 조준
                    this.lactoseMolecules[0].targetX = this.repressor.targetX;
                    this.lactoseMolecules[0].targetY = this.repressor.targetY + 24;
                }
            } else {
                this.repressor.hasLactose = false;
                this.repressor.targetX = 525;
                this.repressor.targetY = 280;
            }
        }

        if (step >= 4) {
            if (!state.glucose) {
                this.cap.hasCamp = true;
                this.cap.targetX = 300;
                this.cap.targetY = 280;
            } else {
                this.cap.hasCamp = false;
                this.cap.targetX = 300;
                this.cap.targetY = 120;
            }
        }

        if (step >= 5) {
            const blockedByRepressor = !state.lactose;
            this.polymerase.isBlocked = blockedByRepressor;
            
            if (blockedByRepressor) {
                // 프로모터 근처까지만 가고 결합하지 않음 (DNA y=280 위쪽에서 부유)
                this.polymerase.targetX = 400;
                this.polymerase.targetY = 190;
            } else {
                this.polymerase.targetX = 425;
                this.polymerase.targetY = 280;
                
                if (!state.glucose) {
                    this.polymerase.targetX = 425;
                }
            }
        }

        if (step === 6) {
            const blockedByRepressor = !state.lactose;
            
            if (blockedByRepressor) {
                // 프로모터 근처까지만 가고 결합하지 않음
                this.polymerase.targetX = 400;
                this.polymerase.targetY = 190;
                this.polymerase.isTranscribing = false;
            } else {
                this.polymerase.isTranscribing = true;
                this.polymerase.targetX = 1150;
                this.polymerase.targetY = 280;
            }
        } else {
            this.polymerase.isTranscribing = false;
        }

        state.previousStep = step;
        this.updateUI();
    }

    // 6단계 애니메이션 전개 중 실시간 동적 현상 처리
    handleDynamicAnimations(speed) {
        // 3단계 이상: 젖당과 억제 단백질의 물리적 결합 애니메이션
        if (state.currentStep >= 3 && state.lactose) {
            if (this.lactoseMolecules.length > 0) {
                const lac = this.lactoseMolecules[0];
                
                if (!this.repressor.hasLactose) {
                    // 억제 단백질이 이미 작동부위 근처에 있었다면 거기서 젖당을 기다림
                    // 그게 아니라면(생성 직후 세포질에 있다면) 작동부위로 가지 않고 세포질에서 젖당과 먼저 만남
                    if (this.repressor.x > 400) {
                        this.repressor.targetX = 525;
                        this.repressor.targetY = 280;
                    } else {
                        // 세포질 중간에서 젖당과 만날 준비
                        this.repressor.targetX = 300;
                        this.repressor.targetY = 350;
                    }

                    // 젖당 분자는 억제 단백질의 아랫쪽 결합 Cleft를 조준 (y + 40)
                    const targetBindX = this.repressor.x;
                    const targetBindY = this.repressor.y + 40;
                    lac.targetX = targetBindX;
                    lac.targetY = targetBindY;
                    
                    const dist = Math.hypot(lac.x - targetBindX, lac.y - targetBindY);
                    if (dist < 40) { // 충돌(결합) 감지 범위 확대하여 바로 결합되도록 함
                        this.repressor.hasLactose = true;
                        lac.isAllolactose = true;
                    }
                } else {
                    // 결합 완료 시 구조가 바뀌고 작동부위에 결합할 수 없어 작동부위 바로 위쪽으로 이동
                    this.repressor.targetX = 525;
                    this.repressor.targetY = 140;
                    // 결합된 상태를 완벽히 유지하기 위해 위치 강제 동기화 (떨어지거나 흔들리지 않음)
                    lac.x = this.repressor.x;
                    lac.y = this.repressor.y + 40;
                    lac.targetX = this.repressor.x;
                    lac.targetY = this.repressor.y + 40;
                }
            }
        }

        if (state.currentStep === 6 && this.polymerase.isTranscribing) {
            if (this.polymerase.x > 590) {
                if (!this.mrna) {
                    this.mrna = new MrnaStrand(590, 370);
                }
                
                const lastPt = this.mrna.points[this.mrna.points.length - 1];
                if (Math.abs(this.polymerase.x - lastPt.x) > 10 && this.polymerase.x < 1110) {
                    this.mrna.addPoint(this.polymerase.x - 30, 370);
                }
            }

            const hasEnzymeZ = this.enzymes.some(e => e.type === 'Z');
            const hasEnzymeY = this.enzymes.some(e => e.type === 'Y');
            const hasEnzymeA = this.enzymes.some(e => e.type === 'A');

            // 피드백 반영: 번역된 효소들 생성 시 X축 간격을 충분히(200px 이상) 띄워 가로 겹침 방지
            if (this.polymerase.x > 675 && !hasEnzymeZ) {
                this.enzymes.push(new EnzymeMolecule(650, 320, 'Z'));
            }
            if (this.polymerase.x > 855 && !hasEnzymeY) {
                this.enzymes.push(new EnzymeMolecule(820, 320, 'Y'));
            }
            if (this.polymerase.x > 1025 && !hasEnzymeA) {
                this.enzymes.push(new EnzymeMolecule(990, 320, 'A'));
            }

            if (this.enzymes.length >= 2 && state.lactose) {
                this.lactoseMolecules.forEach((lac, idx) => {
                    // 억제 단백질에 결합된 첫 번째 젖당(idx 0)은 분해 대상에서 제외하여 결합 모양 유지
                    if (idx === 0) return;

                    // 포도당과 젖당이 모두 있을 때는 미량 전사(Basal)를 표현하기 위해 1개의 젖당만 분해
                    if (state.glucose && idx > 1) return;

                    const zEnzymes = this.enzymes.filter(e => e.type === 'Z');
                    if (zEnzymes.length > 0) {
                        const z = zEnzymes[idx % zEnzymes.length];
                        
                        // 팩맨 효소에 충분히 접근했을 때 분해되도록 인식 반경 확대 (35 -> 60)
                        if (Math.abs(lac.x - z.x) < 60 && Math.abs(lac.y - z.y) < 60) {
                            if (!lac.isSplit) {
                                lac.isSplit = true;
                                const maxCols = 4;
                                const col = (idx - 1) % maxCols;
                                const row = Math.floor((idx - 1) / maxCols);
                                lac.targetX = 650 + col * 100;
                                lac.targetY = 580 + row * 60;
                            }
                        } else if (!lac.isSplit) {
                            lac.targetX = z.x;
                            lac.targetY = z.y;
                        }
                    }
                });
            }
        }
    }

    // 피드백 반영: 2D 물리 엔진 기반 실시간 물질 충돌/척력(Overlap Resolution) 연산
    resolveCollisions() {
        const allObjects = [];
        
        // 포도당 수집
        this.glucoseMolecules.forEach(m => allObjects.push({ obj: m, type: 'glucose', radius: m.radius }));
        
        // 젖당 수집
        this.lactoseMolecules.forEach(m => {
            if (!m.isSplit) {
                allObjects.push({ obj: m, type: 'lactose', radius: m.radius + 6 }); // 결합형 젖당은 좌우 둥근 범위를 커버하게 넉넉히 처리
            } else {
                // 분해된 단당류
                allObjects.push({ obj: m, type: 'split_glucose', radius: 9 });
                allObjects.push({ 
                    obj: {
                        get x() { return m.galactoseX; },
                        set x(v) { m.galactoseX = v; },
                        get y() { return m.galactoseY; },
                        set y(v) { m.galactoseY = v; }
                    }, 
                    type: 'split_galactose', 
                    radius: 9 
                });
            }
        });
        
        // 효소 수집 (거대한 반지름 반영)
        this.enzymes.forEach(e => allObjects.push({ obj: e, type: 'enzyme', radius: e.radius }));
        
        // 억제단백질
        if (state.currentStep >= 2) {
            allObjects.push({ obj: this.repressor, type: 'repressor', radius: this.repressor.radius });
        }
        // CAP
        if (state.currentStep >= 4 && this.cap.targetY === 280) {
            allObjects.push({ obj: this.cap, type: 'cap', radius: this.cap.radius });
        }
        // 중합효소
        if (state.currentStep >= 5 && this.polymerase.targetY === 280) {
            allObjects.push({ obj: this.polymerase, type: 'polymerase', radius: this.polymerase.radius });
        }

        // 이중 루프 척력 연산
        for (let i = 0; i < allObjects.length; i++) {
            for (let j = i + 1; j < allObjects.length; j++) {
                const a = allObjects[i].obj;
                const b = allObjects[j].obj;
                
                // 억제 단백질과 결합할 첫 번째 젖당 분자 간의 척력 연산은 제외 (결합 허용)
                if (
                    this.lactoseMolecules.length > 0 &&
                    ((allObjects[i].type === 'repressor' && b === this.lactoseMolecules[0]) ||
                     (allObjects[j].type === 'repressor' && a === this.lactoseMolecules[0]))
                ) {
                    continue;
                }

                // 젖당 분자와 효소(Z)가 가까워져 분해될 수 있도록 물리적 충돌 반발력 예외 처리
                if (
                    (allObjects[i].type === 'lactose' && allObjects[j].type === 'enzyme') ||
                    (allObjects[j].type === 'lactose' && allObjects[i].type === 'enzyme')
                ) {
                    continue;
                }

                // 젖당 분자와 이미 분해된 조각 간의 충돌 반발력 예외 처리 (분해된 조각이 새 젖당의 진입을 막지 않도록 통과 허용)
                const typeA = allObjects[i].type;
                const typeB = allObjects[j].type;
                if (
                    (typeA === 'lactose' && typeB.startsWith('split_')) ||
                    (typeB === 'lactose' && typeA.startsWith('split_'))
                ) {
                    continue;
                }
                
                const dx = b.x - a.x;
                const dy = b.y - a.y;
                const dist = Math.hypot(dx, dy);
                
                // 두 물체의 충돌 가능 반경
                const minDist = allObjects[i].radius + allObjects[j].radius + 8; // 마진 패딩값
                
                if (dist < minDist && dist > 0.1) {
                    const overlap = minDist - dist;
                    const pushX = (dx / dist) * overlap * 0.45;
                    const pushY = (dy / dist) * overlap * 0.45;

                    // 결합 상태의 정적 개체(중합효소, 작동부착된 억제단백질, CAP)는 물리적으로 부동(Static) 처리
                    const aStatic = (allObjects[i].type === 'repressor' && state.currentStep >= 3 && !state.lactose) ||
                                    (allObjects[i].type === 'cap' && state.currentStep >= 4 && !state.glucose) ||
                                    (allObjects[i].type === 'polymerase' && !allObjects[i].obj.isBlocked);
                                    
                    const bStatic = (allObjects[j].type === 'repressor' && state.currentStep >= 3 && !state.lactose) ||
                                    (allObjects[j].type === 'cap' && state.currentStep >= 4 && !state.glucose) ||
                                    (allObjects[j].type === 'polymerase' && !allObjects[j].obj.isBlocked);

                    if (aStatic && !bStatic) {
                        b.x += pushX * 2;
                        b.y += pushY * 2;
                    } else if (!aStatic && bStatic) {
                        a.x -= pushX * 2;
                        a.y -= pushY * 2;
                    } else if (!aStatic && !bStatic) {
                        a.x -= pushX;
                        a.y -= pushY;
                        b.x += pushX;
                        b.y += pushY;
                    }
                }
            }
        }
    }

    // UI 정보 업데이트
    updateUI() {
        const step = state.currentStep;
        
        document.getElementById("current-step-num").innerText = step;
        document.getElementById("step-title").innerText = STEP_INFO[step].title;
        document.getElementById("step-desc").innerText = STEP_INFO[step].desc;
        
        const playBtn = document.getElementById("btn-play");
        const floatPlayBtn = document.getElementById("float-play");
        if (state.isAutoAdvance) {
            playBtn.innerHTML = `<i class="fa-solid fa-pause"></i> 일시정지`;
            floatPlayBtn.innerHTML = `<i class="fa-solid fa-pause"></i>`;
        } else {
            playBtn.innerHTML = `<i class="fa-solid fa-play"></i> 재생`;
            floatPlayBtn.innerHTML = `<i class="fa-solid fa-play"></i>`;
        }

        const mechCap = document.getElementById("mech-cap");
        const mechRepressor = document.getElementById("mech-repressor");
        const mechResult = document.getElementById("mech-result");

        if (state.glucose) {
            mechCap.className = "mechanism-item inactive";
            mechCap.innerHTML = `<i class="fa-solid fa-circle-xmark"></i> <span>cAMP 비활성 (CAP 탈착)</span>`;
        } else {
            mechCap.className = "mechanism-item active";
            mechCap.innerHTML = `<i class="fa-solid fa-circle-check"></i> <span>cAMP 활성 (CAP 부착)</span>`;
        }

        if (state.lactose) {
            mechRepressor.className = "mechanism-item active";
            mechRepressor.innerHTML = `<i class="fa-solid fa-circle-check"></i> <span>억제 단백질 불활성 (분리됨)</span>`;
        } else {
            mechRepressor.className = "mechanism-item inactive";
            mechRepressor.innerHTML = `<i class="fa-solid fa-circle-xmark"></i> <span>억제 단백질 활성 (작동부위 차단)</span>`;
        }

        if (!state.lactose) {
            mechResult.className = "mechanism-item highlight inactive";
            mechResult.innerHTML = `<i class="fa-solid fa-ban"></i> <span>최종 결과: 전사 차단 (Off)</span>`;
        } else {
            if (state.glucose) {
                mechResult.className = "mechanism-item highlight active";
                mechResult.style.color = "#f59e0b";
                mechResult.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> <span>최종 결과: 미량 전사 (Basal)</span>`;
            } else {
                mechResult.className = "mechanism-item highlight active";
                mechResult.style.color = "";
                mechResult.innerHTML = `<i class="fa-solid fa-dna"></i> <span>최종 결과: 강력한 전사 활성 (High)</span>`;
            }
        }
    }

    // ==========================================================================
    // 4. 화면 드로잉 (그리기 루프)
    // ==========================================================================
    render() {
        const ctx = this.ctx;
        const width = this.canvas.width / window.devicePixelRatio;
        const height = this.canvas.height / window.devicePixelRatio;

        ctx.clearRect(0, 0, width, height);

        ctx.save();
        ctx.translate(state.transform.x, state.transform.y);
        ctx.scale(state.transform.scale, state.transform.scale);

        this.drawBackgroundGrid(ctx);
        this.drawDna(ctx);

        if (this.mrna) {
            this.mrna.draw(ctx);
        }

        // 단백질(포그라운드 구조물)을 분자들보다 먼저 그림
        if (state.currentStep >= 2) {
            this.repressor.update(state.playSpeed, state.isPlaying);
            this.repressor.draw(ctx);
        }
        if (state.currentStep >= 4) {
            this.cap.update(state.playSpeed, state.isPlaying);
            this.cap.draw(ctx);
        }
        if (state.currentStep >= 5) {
            this.polymerase.update(state.playSpeed, state.isPlaying);
            this.polymerase.draw(ctx);
        }

        // 효소 및 기질(포도당, 젖당) 분자들을 단백질 위에 오도록 나중에 그림
        this.enzymes.forEach(e => {
            e.update(state.playSpeed, state.isPlaying);
            e.draw(ctx);
        });

        this.glucoseMolecules.forEach(g => {
            g.update(state.playSpeed, state.isPlaying);
            g.draw(ctx);
        });

        this.lactoseMolecules.forEach(l => {
            l.update(state.playSpeed, state.isPlaying);
            l.draw(ctx);
        });

        ctx.restore();
    }

    drawBackgroundGrid(ctx) {
        ctx.strokeStyle = state.isDark ? "rgba(255, 255, 255, 0.03)" : "rgba(15, 23, 42, 0.03)";
        ctx.lineWidth = 1;
        const gridGap = 40;
        
        for (let x = -1000; x < 2500; x += gridGap) {
            ctx.beginPath();
            ctx.moveTo(x, -1000);
            ctx.lineTo(x, 2000);
            ctx.stroke();
        }
        for (let y = -1000; y < 2000; y += gridGap) {
            ctx.beginPath();
            ctx.moveTo(-1000, y);
            ctx.lineTo(2500, y);
            ctx.stroke();
        }
    }

    drawDna(ctx) {
        ctx.save();
        ctx.lineWidth = 6;
        ctx.strokeStyle = state.isDark ? "#475569" : "#cbd5e1";
        
        const topY = DNA_Y - 14;
        const bottomY = DNA_Y + 14;
        
        ctx.beginPath();
        ctx.moveTo(0, topY);
        ctx.lineTo(BASE_WIDTH, topY);
        ctx.moveTo(0, bottomY);
        ctx.lineTo(BASE_WIDTH, bottomY);
        ctx.stroke();

        ctx.lineWidth = 2;
        ctx.strokeStyle = state.isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.1)";
        for (let x = 10; x < BASE_WIDTH; x += 16) {
            ctx.beginPath();
            ctx.moveTo(x, topY);
            ctx.lineTo(x, bottomY);
            ctx.stroke();
        }
        ctx.restore();

        for (const [key, part] of Object.entries(DNA_PARTS)) {
            ctx.save();
            ctx.fillStyle = part.color;
            ctx.globalAlpha = state.isDark ? 0.45 : 0.35;
            
            ctx.beginPath();
            ctx.roundRect(part.start, DNA_Y - 25, part.end - part.start, 50, 8);
            ctx.fill();

            ctx.globalAlpha = 1.0;
            ctx.lineWidth = state.isDark ? 3 : 2;
            ctx.strokeStyle = part.color;
            ctx.stroke();

            if (part.label) {
                ctx.fillStyle = state.isDark ? "#ffffff" : "#0f172a";
                ctx.font = "bold 13px Noto Sans KR";
                ctx.textAlign = "center";
                ctx.fillText(part.label, part.start + (part.end - part.start) / 2, DNA_Y + 65);
            }
            ctx.restore();
        }
    }

    // ==========================================================================
    // 5. 확대 / 축소 / 패닝(드래그 및 핀치 줌) 인터랙션 로직
    // ==========================================================================
    initInteraction() {
        let isDrag = false;
        let startX = 0;
        let startY = 0;
        
        let touchStartDist = 0;
        let touchStartScale = 1;

        const getDistance = (t1, t2) => {
            return Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
        };

        const getCenter = (t1, t2) => {
            return {
                x: (t1.clientX + t2.clientX) / 2,
                y: (t1.clientY + t2.clientY) / 2
            };
        };

        this.canvas.addEventListener("mousedown", (e) => {
            isDrag = true;
            this.canvas.style.cursor = "grabbing";
            startX = e.clientX - state.transform.x;
            startY = e.clientY - state.transform.y;
        });

        window.addEventListener("mousemove", (e) => {
            if (!isDrag) return;
            state.transform.x = e.clientX - startX;
            state.transform.y = e.clientY - startY;
        });

        window.addEventListener("mouseup", () => {
            isDrag = false;
            this.canvas.style.cursor = "grab";
        });

        this.canvas.addEventListener("wheel", (e) => {
            e.preventDefault();
            const zoomFactor = 1.1;
            const rect = this.canvas.getBoundingClientRect();
            
            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;

            const worldX = (mouseX - state.transform.x) / state.transform.scale;
            const worldY = (mouseY - state.transform.y) / state.transform.scale;

            if (e.deltaY < 0) {
                state.transform.scale = Math.min(state.transform.scale * zoomFactor, 4.0);
            } else {
                state.transform.scale = Math.max(state.transform.scale / zoomFactor, 0.5);
            }

            state.transform.x = mouseX - worldX * state.transform.scale;
            state.transform.y = mouseY - worldY * state.transform.scale;
        }, { passive: false });

        this.canvas.addEventListener("touchstart", (e) => {
            const rect = this.canvas.getBoundingClientRect();
            
            if (e.touches.length === 1) {
                isDrag = true;
                startX = e.touches[0].clientX - state.transform.x;
                startY = e.touches[0].clientY - state.transform.y;
            } else if (e.touches.length === 2) {
                isDrag = false;
                touchStartDist = getDistance(e.touches[0], e.touches[1]);
                touchStartScale = state.transform.scale;
                
                const touchCenter = getCenter(e.touches[0], e.touches[1]);
                const centerOnCanvas = {
                    x: touchCenter.x - rect.left,
                    y: touchCenter.y - rect.top
                };
                
                this.touchWorldCenter = {
                    x: (centerOnCanvas.x - state.transform.x) / state.transform.scale,
                    y: (centerOnCanvas.y - state.transform.y) / state.transform.scale
                };
            }
        });

        this.canvas.addEventListener("touchmove", (e) => {
            const rect = this.canvas.getBoundingClientRect();
            
            if (isDrag && e.touches.length === 1) {
                state.transform.x = e.touches[0].clientX - startX;
                state.transform.y = e.touches[0].clientY - startY;
            } else if (e.touches.length === 2) {
                const currentDist = getDistance(e.touches[0], e.touches[1]);
                if (touchStartDist === 0) return;

                const factor = currentDist / touchStartDist;
                const newScale = Math.max(0.5, Math.min(touchStartScale * factor, 4.0));

                const touchCenter = getCenter(e.touches[0], e.touches[1]);
                const centerOnCanvas = {
                    x: touchCenter.x - rect.left,
                    y: touchCenter.y - rect.top
                };

                state.transform.scale = newScale;
                state.transform.x = centerOnCanvas.x - this.touchWorldCenter.x * state.transform.scale;
                state.transform.y = centerOnCanvas.y - this.touchWorldCenter.y * state.transform.scale;
            }
        });

        this.canvas.addEventListener("touchend", () => {
            isDrag = false;
            touchStartDist = 0;
        });
    }

    zoomIn() {
        const rect = this.canvas.getBoundingClientRect();
        const centerX = rect.width / 2;
        const centerY = rect.height / 2;
        const worldX = (centerX - state.transform.x) / state.transform.scale;
        const worldY = (centerY - state.transform.y) / state.transform.scale;

        state.transform.scale = Math.min(state.transform.scale * 1.25, 4.0);
        state.transform.x = centerX - worldX * state.transform.scale;
        state.transform.y = centerY - worldY * state.transform.scale;
    }

    zoomOut() {
        const rect = this.canvas.getBoundingClientRect();
        const centerX = rect.width / 2;
        const centerY = rect.height / 2;
        const worldX = (centerX - state.transform.x) / state.transform.scale;
        const worldY = (centerY - state.transform.y) / state.transform.scale;

        state.transform.scale = Math.max(state.transform.scale / 1.25, 0.5);
        state.transform.x = centerX - worldX * state.transform.scale;
        state.transform.y = centerY - worldY * state.transform.scale;
    }

    zoomFit() {
        const rect = this.canvas.parentElement.getBoundingClientRect();
        const scaleX = rect.width / (BASE_WIDTH + 100);
        const scaleY = rect.height / (BASE_HEIGHT + 100);
        const bestScale = Math.max(0.4, Math.min(scaleX, scaleY, 1.2));
        
        state.transform.scale = bestScale;
        state.transform.x = (rect.width - BASE_WIDTH * bestScale) / 2;
        state.transform.y = (rect.height - BASE_HEIGHT * bestScale) / 2;
    }
}

// ==========================================================================
// 6. DOM 이벤트 리스너 연동 & 초기화
// ==========================================================================
document.addEventListener("DOMContentLoaded", () => {
    const simulator = new OperonSimulator("operon-canvas");

    // 1) 테마 토글 제어
    const themeBtn = document.getElementById("theme-toggle");
    const loadTheme = () => {
        const savedTheme = localStorage.getItem("operon-theme") || "light";
        if (savedTheme === "dark") {
            document.body.classList.replace("light-mode", "dark-mode");
            themeBtn.innerHTML = `<i class="fa-solid fa-sun"></i>`;
            state.isDark = true;
        } else {
            document.body.classList.replace("dark-mode", "light-mode");
            themeBtn.innerHTML = `<i class="fa-solid fa-moon"></i>`;
            state.isDark = false;
        }
    };
    loadTheme();

    themeBtn.addEventListener("click", () => {
        if (document.body.classList.contains("light-mode")) {
            document.body.classList.replace("light-mode", "dark-mode");
            themeBtn.innerHTML = `<i class="fa-solid fa-sun"></i>`;
            localStorage.setItem("operon-theme", "dark");
            state.isDark = true;
        } else {
            document.body.classList.replace("dark-mode", "light-mode");
            themeBtn.innerHTML = `<i class="fa-solid fa-moon"></i>`;
            localStorage.setItem("operon-theme", "light");
            state.isDark = false;
        }
    });

    // 2) 사이드바 접기/펼치기 제어
    const sidebar = document.getElementById("sidebar");
    const sidebarToggle = document.getElementById("sidebar-toggle");
    const sidebarOpenBtn = document.getElementById("sidebar-open-btn");

    const handleSidebarToggle = (collapse) => {
        if (collapse) {
            sidebar.classList.add("collapsed");
        } else {
            sidebar.classList.remove("collapsed");
        }
        setTimeout(() => {
            simulator.resize();
            simulator.zoomFit();
        }, 320);
    };

    sidebarToggle.addEventListener("click", () => handleSidebarToggle(true));
    sidebarOpenBtn.addEventListener("click", () => handleSidebarToggle(false));

    // 3) 환경 조건 토글 설정
    const glucoseSwitch = document.getElementById("glucose-switch");
    const lactoseSwitch = document.getElementById("lactose-switch");
    const glucoseStatus = document.getElementById("glucose-status");
    const lactoseStatus = document.getElementById("lactose-status");

    // 피드백 반영: 환경 설정 토글 시 기존 줌/위치 유지(resetSimulation(true))
    glucoseSwitch.addEventListener("change", (e) => {
        state.glucose = e.target.checked;
        if (state.glucose) {
            glucoseStatus.innerText = "있음 (+)";
            glucoseStatus.classList.remove("active");
        } else {
            glucoseStatus.innerText = "없음 (-)";
            glucoseStatus.classList.add("active");
        }
        // 환경 조건 변경 시 시뮬레이션을 1단계로 완전 초기화 및 일시정지 (줌은 유지)
        state.currentStep = 1;
        state.isPlaying = false;
        state.isAutoAdvance = false;
        simulator.resetSimulation(true);
        simulator.updateStepLogic();
    });

    lactoseSwitch.addEventListener("change", (e) => {
        state.lactose = e.target.checked;
        if (state.lactose) {
            lactoseStatus.innerText = "있음 (+)";
            lactoseStatus.classList.add("active");
        } else {
            lactoseStatus.innerText = "없음 (-)";
            lactoseStatus.classList.remove("active");
        }
        // 환경 조건 변경 시 시뮬레이션을 1단계로 완전 초기화 및 일시정지 (줌은 유지)
        state.currentStep = 1;
        state.isPlaying = false;
        state.isAutoAdvance = false;
        simulator.resetSimulation(true);
        simulator.updateStepLogic();
    });

    // 4) 줌 컨트롤러 버튼
    document.getElementById("zoom-in-btn").addEventListener("click", () => simulator.zoomIn());
    document.getElementById("zoom-out-btn").addEventListener("click", () => simulator.zoomOut());
    document.getElementById("zoom-fit-btn").addEventListener("click", () => simulator.zoomFit());

    // 5) 속도 조절 조작
    const speedRange = document.getElementById("speed-range");
    const speedVal = document.getElementById("speed-val");
    speedRange.addEventListener("input", (e) => {
        state.playSpeed = parseFloat(e.target.value);
        speedVal.innerText = state.playSpeed + "x";
    });

    // 6) 시뮬레이터 조작 제어 연동
    const playStateToggle = () => {
        if (!state.isAutoAdvance) {
            state.isPlaying = true;
            state.isAutoAdvance = true;
        } else {
            state.isPlaying = false;
            state.isAutoAdvance = false;
        }
        simulator.updateStepLogic();
    };

    const prevStep = () => {
        if (state.currentStep > 1) {
            state.currentStep--;
            // 화면이 일시정지 상태여도 시각적으로 표현되도록 강제 재생
            state.isPlaying = true;
            state.isAutoAdvance = false; // 수동 모드 유지
            // 역주행 슬라이딩을 방지하고 해당 단계를 처음부터 다시 보여주기 위해 리셋
            simulator.resetSimulation(true);
            simulator.updateStepLogic();
        }
    };

    const nextStep = () => {
        if (state.currentStep < state.maxSteps) {
            state.currentStep++;
            // 화면이 일시정지 상태여도 시각적으로 표현되도록 강제 재생
            state.isPlaying = true;
            state.isAutoAdvance = false; // 수동 모드 유지
            simulator.updateStepLogic();
        } else {
            state.isPlaying = false;
            state.isAutoAdvance = false;
            simulator.updateStepLogic();
        }
    };

    const resetSim = () => {
        state.currentStep = 1;
        state.isPlaying = false;
        state.isAutoAdvance = false;
        simulator.resetSimulation(false); // 초기화 버튼 누르면 줌과 위치도 다시 화면맞춤 초기화시킴
        simulator.updateStepLogic();
    };

    document.getElementById("btn-play").addEventListener("click", playStateToggle);
    document.getElementById("btn-prev").addEventListener("click", prevStep);
    document.getElementById("btn-next").addEventListener("click", nextStep);
    document.getElementById("btn-reset").addEventListener("click", resetSim);

    // 설명창 접기/펼치기 토글 버튼 이벤트
    document.getElementById("toggle-overlay-btn").addEventListener("click", () => {
        document.getElementById("status-overlay").classList.toggle("collapsed");
    });

    document.getElementById("float-play").addEventListener("click", playStateToggle);
    document.getElementById("float-prev").addEventListener("click", prevStep);
    document.getElementById("float-next").addEventListener("click", nextStep);
    document.getElementById("float-reset").addEventListener("click", resetSim);

    // 7) 메인 시뮬레이션 애니메이션 루프
    let stepTimer = 0;
    const loop = (timestamp) => {
        // 애니메이션 진행 시 실시간 2D 충돌/척력 해결 수행
        simulator.resolveCollisions();
        simulator.render();
        
        if (state.isPlaying) {
            simulator.handleDynamicAnimations(state.playSpeed);

            if (state.isAutoAdvance) {
                stepTimer += (timestamp - state.lastTime) * state.playSpeed;
                if (stepTimer > 3000) { 
                    stepTimer = 0;
                    if (state.currentStep < state.maxSteps) {
                        state.currentStep++;
                        simulator.updateStepLogic();
                    } else {
                        state.isPlaying = false;
                        state.isAutoAdvance = false;
                        simulator.updateUI();
                    }
                }
            } else {
                stepTimer = 0;
            }
        } else {
            stepTimer = 0;
        }

        state.lastTime = timestamp;
        requestAnimationFrame(loop);
    };

    // 첫 실행
    simulator.updateStepLogic();
    requestAnimationFrame((timestamp) => {
        state.lastTime = timestamp;
        loop(timestamp);
    });
});
