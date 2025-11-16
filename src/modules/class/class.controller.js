import { classRepository } from './class.repository.js';

export const classController = {
	getAll: async (req, res) => {
		const search = req.query.search;
		let classes;
		if (search) {
			classes = await classRepository.findBySearch(search);
		} else {
			classes = await classRepository.findAll();
		}
		res.json(classes);
	},
	getAllPaginated: async (req, res) => {
		const page = parseInt(req.query.page) || 1;
		const limit = parseInt(req.query.limit) || 10;
		const result = await classRepository.findAllPaginated({ page, limit });
		res.json(result);
	},
	getById: async (req, res) => {
		const kelas = await classRepository.findById(req.params.id);
		if (!kelas) return res.status(404).json({ message: 'Class not found' });
		res.json(kelas);
	},
	create: async (req, res) => {
		try {
			const data = req.body;
			const user = req.user;
			data.created_by = user?.name || null;
			data.updated_by = user?.name || null;
			const newClass = await classRepository.create(data);
			res.status(201).json(newClass);
		} catch (err) {
			res.status(500).json({ message: err.message });
		}
	},
	update: async (req, res) => {
		try {
			const user = req.user;
			const data = { ...req.body, updated_by: user?.name || null };
			const updated = await classRepository.update(req.params.id, data);
			res.json(updated);
		} catch (err) {
			res.status(500).json({ message: err.message });
		}
	},
	delete: async (req, res) => {
		try {
			await classRepository.delete(req.params.id);
			res.json({ message: 'Class deleted' });
		} catch (err) {
			res.status(500).json({ message: err.message });
		}
	},
};
