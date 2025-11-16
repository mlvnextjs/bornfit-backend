import { reportRepository } from './report.repository.js';

export const reportController = {
	classReport: async (req, res) => {
		const { startDate, endDate } = req.query;
		const result = await reportRepository.classReport(startDate, endDate);
		res.json(result);
	},
	memberActivityReport: async (req, res) => {
		const memberId = req.params.memberId;
		const { startDate, endDate } = req.query;
		const result = await reportRepository.memberActivityReport(Number(memberId), startDate, endDate);
		res.json(result);
	},
	instructorReport: async (req, res) => {
		const instructorId = req.params.instructorId;
		const { startDate, endDate } = req.query;
		const result = await reportRepository.instructorReport(Number(instructorId), startDate, endDate);
		res.json(result);
	},
	revenueReport: async (req, res) => {
		const { startDate, endDate } = req.query;
		const result = await reportRepository.revenueReport(startDate, endDate);
		res.json(result);
	}
};
