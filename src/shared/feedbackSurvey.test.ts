import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DRIVER_SURVEY_QUESTIONS,
  PASSENGER_SURVEY_QUESTIONS,
  TRIP_RATING_TAGS,
  buildSurveyAnswerList,
  getSurveyQuestionsForRole,
  validateSurveyResponses,
} from './feedbackSurvey';

test('getSurveyQuestionsForRole returns distinct role-tailored surveys', () => {
  const pQs = getSurveyQuestionsForRole('PASSENGER');
  const dQs = getSurveyQuestionsForRole('DRIVER');
  assert.equal(pQs.length, PASSENGER_SURVEY_QUESTIONS.length);
  assert.equal(dQs.length, DRIVER_SURVEY_QUESTIONS.length);
  assert.notEqual(pQs[0].id, dQs[0].id);
  assert.ok(TRIP_RATING_TAGS.length >= 4);
});

test('validateSurveyResponses flags missing required single-choice questions', () => {
  const invalid = validateSurveyResponses('PASSENGER', {});
  assert.equal(invalid.valid, false);
  assert.deepEqual(invalid.missingQuestionIds, ['p_ease_of_booking', 'p_wait_time']);
  assert.ok(invalid.firstErrorMessage);

  const valid = validateSurveyResponses('PASSENGER', {
    p_ease_of_booking: [PASSENGER_SURVEY_QUESTIONS[0].options[0]],
    p_wait_time: [PASSENGER_SURVEY_QUESTIONS[1].options[0]],
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.missingQuestionIds, []);
  assert.equal(valid.firstErrorMessage, null);
});

test('buildSurveyAnswerList filters invalid options and keeps valid selected answers', () => {
  const list = buildSurveyAnswerList('DRIVER', {
    d_offer_flow: [DRIVER_SURVEY_QUESTIONS[0].options[0], 'Đáp án giả mạo'],
    d_helpful_features: [
      DRIVER_SURVEY_QUESTIONS[2].options[0],
      DRIVER_SURVEY_QUESTIONS[2].options[1],
    ],
  });
  assert.equal(list.length, 2);
  assert.deepEqual(list[0].answers, [DRIVER_SURVEY_QUESTIONS[0].options[0]]);
  assert.equal(list[1].answers.length, 2);
});
