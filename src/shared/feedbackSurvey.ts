import type { FeedbackSurveyAnswer } from './types';

export type SurveyQuestionType = 'single' | 'multiple';

export interface FeedbackSurveyQuestion {
  id: string;
  title: string;
  subtitle?: string;
  type: SurveyQuestionType;
  required: boolean;
  options: string[];
}

export const TRIP_RATING_TAGS: string[] = [
  'Lái xe an toàn',
  'Xe sạch sẽ',
  'Đón đúng giờ',
  'Thân thiện, lịch sự',
  'Đúng lộ trình',
];

export const PASSENGER_SURVEY_QUESTIONS: FeedbackSurveyQuestion[] = [
  {
    id: 'p_ease_of_booking',
    title: 'Thao tác đặt xe trên CaMauGo có dễ sử dụng không?',
    subtitle: 'Chọn 1 đáp án phù hợp nhất',
    type: 'single',
    required: true,
    options: [
      'Rất dễ, đặt nhanh trong vài giây',
      'Khá dễ, chỉ cần làm quen một chút',
      'Hơi rối, cần tối giản thêm',
      'Khó sử dụng',
    ],
  },
  {
    id: 'p_wait_time',
    title: 'Thời gian chờ kết nối tài xế thường như thế nào?',
    subtitle: 'Chọn 1 đáp án',
    type: 'single',
    required: true,
    options: [
      'Nhanh (dưới 3 phút)',
      'Chấp nhận được (3–5 phút)',
      'Hơi lâu (trên 5 phút)',
      'Chưa từng đặt chuyến',
    ],
  },
  {
    id: 'p_favorite_points',
    title: 'Bạn hài lòng nhất ở điểm nào của CaMauGo?',
    subtitle: 'Có thể chọn nhiều đáp án',
    type: 'multiple',
    required: false,
    options: [
      'Định vị điểm đón Cà Mau – Bạc Liêu rõ ràng',
      'Thông tin tài xế & biển số minh bạch',
      'Nhắn tin / gọi điện tài xế thuận tiện',
      'Chia sẻ hành trình qua Zalo an toàn',
      'Giao diện gọn gàng, dễ nhìn',
    ],
  },
  {
    id: 'p_improvements',
    title: 'Bạn muốn CaMauGo cải thiện thêm điều gì?',
    subtitle: 'Có thể chọn nhiều đáp án',
    type: 'multiple',
    required: false,
    options: [
      'Tìm kiếm địa điểm & hẻm nhỏ chính xác hơn',
      'Tăng thêm xe máy và taxi vào giờ cao điểm',
      'Tối ưu tốc độ tải bản đồ',
      'Thông báo trạng thái chuyến chi tiết hơn',
      'Hoàn thiện tính năng đặt lịch trước',
    ],
  },
];

export const DRIVER_SURVEY_QUESTIONS: FeedbackSurveyQuestion[] = [
  {
    id: 'd_offer_flow',
    title: 'Quy trình bật Online và nhận cuốc trong 20 giây có thuận tiện không?',
    subtitle: 'Chọn 1 đáp án phù hợp nhất',
    type: 'single',
    required: true,
    options: [
      'Rất thuận tiện, thao tác nhanh',
      'Ổn, đôi lúc cần chú ý chuông báo hơn',
      'Thời gian 20 giây hơi ngắn',
      'Cần làm nút bấm lớn và dễ nhìn hơn',
    ],
  },
  {
    id: 'd_map_accuracy',
    title: 'Thông tin điểm đón, điểm đến và định vị bản đồ có rõ ràng không?',
    subtitle: 'Chọn 1 đáp án',
    type: 'single',
    required: true,
    options: [
      'Rất rõ và chính xác',
      'Khá rõ, đôi khi lệch nhẹ GPS',
      'Chưa rõ tên hẻm hoặc địa danh nhỏ tại Cà Mau',
      'Cần cải thiện nhiều',
    ],
  },
  {
    id: 'd_helpful_features',
    title: 'Tính năng nào hỗ trợ bạn tốt nhất khi chạy xe?',
    subtitle: 'Có thể chọn nhiều đáp án',
    type: 'multiple',
    required: false,
    options: [
      'Không ép nhận cuốc, tự chủ thời gian',
      'Gợi ý điểm đón đông khách tại Cà Mau',
      'Nút gọi điện & nhắn tin nhanh cho khách',
      'Thống kê số chuyến & quãng đường rõ ràng',
      'Đăng ký và theo dõi hồ sơ tài xế trực tuyến',
    ],
  },
  {
    id: 'd_improvements',
    title: 'Bạn muốn CaMauGo nâng cấp thêm điều gì cho tài xế?',
    subtitle: 'Có thể chọn nhiều đáp án',
    type: 'multiple',
    required: false,
    options: [
      'Âm báo cuốc mới to và rõ hơn',
      'Tối ưu pin và định vị GPS ổn định hơn',
      'Thêm gợi ý khu vực đông khách theo khung giờ',
      'Cải thiện mục lịch sử và thống kê chuyến',
      'Cập nhật thông tin phương tiện & giấy tờ nhanh hơn',
    ],
  },
];

export function getSurveyQuestionsForRole(
  role: 'PASSENGER' | 'DRIVER'
): FeedbackSurveyQuestion[] {
  return role === 'DRIVER' ? DRIVER_SURVEY_QUESTIONS : PASSENGER_SURVEY_QUESTIONS;
}

export function validateSurveyResponses(
  role: 'PASSENGER' | 'DRIVER',
  responses: Record<string, string[]>
): { valid: boolean; missingQuestionIds: string[]; firstErrorMessage: string | null } {
  const questions = getSurveyQuestionsForRole(role);
  const missingQuestionIds: string[] = [];
  for (const q of questions) {
    if (q.required) {
      const picked = responses[q.id] ?? [];
      if (picked.length === 0) {
        missingQuestionIds.push(q.id);
      }
    }
  }
  return {
    valid: missingQuestionIds.length === 0,
    missingQuestionIds,
    firstErrorMessage:
      missingQuestionIds.length > 0
        ? 'Vui lòng chọn câu trả lời cho các câu hỏi bắt buộc có dấu *.'
        : null,
  };
}

export function buildSurveyAnswerList(
  role: 'PASSENGER' | 'DRIVER',
  responses: Record<string, string[]>
): FeedbackSurveyAnswer[] {
  const questions = getSurveyQuestionsForRole(role);
  return questions
    .map((q) => {
      const picked = (responses[q.id] ?? []).filter((opt) => q.options.includes(opt));
      return {
        questionId: q.id,
        question: q.title,
        answers: picked,
      };
    })
    .filter((entry) => entry.answers.length > 0);
}
