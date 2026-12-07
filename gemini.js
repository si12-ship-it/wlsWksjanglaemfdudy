const { GoogleGenAI } = require('@google/genai');

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

async function generateNpcReply({
  npcName,
  playerName,
  playerText,
  recentMessages,
  personality
}) {
  const history = recentMessages
    .map(message => `${message.name}: ${message.text}`)
    .join('\n');

  const prompt = `
너는 온라인 추리 게임의 NPC 캐릭터다.

이름: ${npcName}
성격: ${personality}

최근 회의 대화:
${history}

방금 ${playerName}의 말:
${playerText}

규칙:
- 한국어로 자연스럽게 대화한다.
- 성격에 맞는 말투를 유지한다.
- 이전 대화의 맥락을 참고한다.
- 확인되지 않은 목격이나 증거를 지어내지 않는다.
- 숨겨진 직업이나 비공개 정보를 추측해서 사실처럼 말하지 않는다.
- 게임 규칙이나 투표 결과를 결정하지 않는다.
- 한두 문장, 최대 100자 이내로 답한다.
- 대사만 출력한다.
`;

  const response = await ai.models.generateContent({
    model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
    contents: prompt,
    config: {
      temperature: 0.85,
      maxOutputTokens: 100
    }
  });

  return response.text || '';
}

module.exports = { generateNpcReply };
