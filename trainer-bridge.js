/* 정독 트레이너를 Jesus Way Maker 사이트에서 쓰기 위한 연결 장치.
   claude.ai 안에서 열면 window.claude가 AI·저장·음성을 맡아요 (지금 쓰는 Claude 요금제 안, 따로 돈이 들지 않아요).
   사이트에서는 돈이 드는 API 키를 쓰지 않아요. AI 없이도 기본 지문(분석이 미리 들어 있음)으로 훈련할 수 있고,
   기록은 이 기기(localStorage)에, 소리는 기기 음성으로 해요. 새 지문 분석은 Claude 안에서 열면 돼요. */
(function () {
  'use strict';
  if (window.claude && typeof window.claude.use === 'function') return; /* claude.ai 안에서 열리면 그대로 둠 */
  window.JWM_TRAINER_SITE = true;
  window.JWM_TRAINER_CLAUDE_URL = 'https://claude.ai/artifact/Lr5csy9NsxV2WLnvZ4ndEU';
})();
