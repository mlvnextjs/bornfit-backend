import { ratingRepository } from './rating.repository.js';

export const ratingController = {
	getAll: async (req, res) => {
		const ratings = await ratingRepository.findAll();
		res.json(ratings);
	},
	getByClass: async (req, res) => {
		const ratings = await ratingRepository.findByClass(req.params.classId);
		res.json(ratings);
	},
	getByInstructor: async (req, res) => {
		const ratings = await ratingRepository.findByInstructor(req.params.instructorId);
		res.json(ratings);
	},
	getByMember: async (req, res) => {
		const ratings = await ratingRepository.findByMember(req.params.memberId);
		res.json(ratings);
	},
	create: async (req, res) => {
		try {
			const data = req.body;
			data.member_id = req.user?.id;
			const newRating = await ratingRepository.create(data);
			res.status(201).json(newRating);
		} catch (err) {
			res.status(500).json({ message: err.message });
		}
	},
	averageByClass: async (req, res) => {
		const avg = await ratingRepository.averageByClass(req.params.classId);
		res.json({ classId: req.params.classId, average: avg });
	},
	averageByInstructor: async (req, res) => {
		const avg = await ratingRepository.averageByInstructor(req.params.instructorId);
		res.json({ instructorId: req.params.instructorId, average: avg });
	}
};
