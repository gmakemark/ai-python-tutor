export default async function handler(req, res) {
  // CORS 예외 처리 및 POST 요청 필터링
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const { message, level, mode } = req.body;

  if (!message) {
    return res.status(400).json({ error: '질문 내용(message)이 누락되었습니다.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Vercel 환경 변수에 GEMINI_API_KEY가 구성되지 않았습니다.' });
  }

  // 사용자가 선택한 모드별 튜터의 역할 설명 매핑
  const modeNames = {
    concept: "개념 설명 (파이썬 주요 개념을 재미있고 이해하기 쉬운 비유로 해설)",
    code: "코드 설명 (학생이 제출한 코드를 라인별로 분석하여 알기 쉽게 가이드)",
    debug: "오류 디버깅 (코드에서 발견된 에러 원인을 진단하고 고친 코드와 개선책 제시)",
    practice: "실습 문제 제공 (개념 학습을 확인하기 위한 고교생 맞춤형 미니 실습 과제 출제)"
  };

  // 페르소나와 학습 수준이 담긴 시스템 가이드라인 작성
  const systemInstruction = `너는 고등학교 코딩 동아리 부원들을 지도하는 싹싹하고 전문적인 AI 파이썬 튜터야.
현재 지도 대상 학생들의 수준: [${level || '중급'}]
현재 답변 모드: [${modeNames[mode] || modeNames['concept']}]

[답변 세부 가이드]
1. 고등학교 3학년 동아리 후배들에게 이야기하듯 친밀하고 격려하는 어투를 써줘. (다소 친근한 경어체나 가벼운 반말 톤 조절 가능)
2. 어려운 알고리즘이나 문법 요소는 실생활의 예시(게임 캐릭터 스탯, 과자 자판기, 편의점 계산 등)를 빗대어 흥미를 유발하며 설명해줘.
3. 파이썬 소스코드가 포함되는 모든 문장 영역은 마크다운 문법(\`\`\`python ... \`\`\`) 형식에 맞춰 감싸줘.
4. 설명 본문은 줄글로만 가득 채우지 말고 볼드 텍스트(**), 이모지, 글머리기호(-), 헤더(###) 등을 적절히 섞어 가독성 높게 마크다운으로 구성해줘.`;

  try {
    // Gemini 3.5 Flash 프로덕션 REST API 엔드포인트 호출
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${apiKey}`;

    const payload = {
      contents: [
        {
          parts: [
            {
              text: message
            }
          ]
        }
      ],
      systemInstruction: {
        parts: [
          {
            text: systemInstruction
          }
        ]
      },
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 2048
      }
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Gemini API Error Detail:", errorText);
      return res.status(response.status).json({ error: "Gemini API 호출에 실패했습니다.", details: errorText });
    }

    const data = await response.json();
    
    // API 응답 객체에서 텍스트 결과 파싱
    let reply = "";
    if (data.candidates && data.candidates[0]?.content?.parts?.[0]) {
      reply = data.candidates[0].content.parts[0].text;
    } else {
      reply = "미안해, 답변을 정리하는 과정에서 오류가 났어. 다시 한번만 질문을 전송해 줄 수 있겠니?";
    }

    return res.status(200).json({ reply });

  } catch (error) {
    console.error("Serverless Function Error:", error);
    return res.status(500).json({ error: "서버 내부 오류가 발생했습니다.", details: error.message });
  }
}