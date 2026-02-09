import prisma from '../../config/database.js';

/**
 * Generate recurring class instances based on pattern
 */
const generateRecurringClasses = async (parentData) => {
	const {
		event_plan_id,
		instructor_id,
		trainer_id,
		name,
		class_type,
		notes,
		recurrence_days,
		recurrence_start_time,
		recurrence_end_time,
		valid_from,
		valid_until,
		created_at,
		created_by,
		updated_at,
		updated_by,
		class_date,
		event,
	} = parentData;

	// Parse recurrence_days (e.g., ["monday","wednesday","friday"])
	const days = JSON.parse(recurrence_days);
	const dayMap = {
		sunday: 0,
		monday: 1,
		tuesday: 2,
		wednesday: 3,
		thursday: 4,
		friday: 5,
		saturday: 6,
	};

	const startDate = new Date(valid_from);
	const endDate = new Date(valid_until);
	const classInstances = [];

	// Iterate through date range
	let currentDate = new Date(startDate);
	while (currentDate <= endDate) {
		const dayName = Object.keys(dayMap).find(
			(key) => dayMap[key] === currentDate.getDay()
		);

		// If this day is in recurrence pattern
		if (days.includes(dayName)) {
			// Build datetime for start_time and end_time
			const [startHour, startMinute] = recurrence_start_time.split(':');
			const [endHour, endMinute] = recurrence_end_time.split(':');

			// const classDate = new Date(currentDate);
			// classDate.setHours(0, 0, 0, 0);

			const startTime = new Date(currentDate);
			startTime.setHours(parseInt(startHour), parseInt(startMinute), 0, 0);
			startTime.setHours(startTime.getHours() + 7); // <-- Tambah 7

			const endTime = new Date(currentDate);
			endTime.setHours(parseInt(endHour), parseInt(endMinute), 0, 0);
			endTime.setHours(endTime.getHours() + 7); // <-- Tambah 7

			if (event === "create") {
				const classInstance = {
					event_plan_id,
					name,
					class_date: startTime,
					start_time: startTime,
					end_time: endTime,
					class_type,
					notes,
					is_recurring: false, // child classes are not recurring themselves
					valid_from,
					valid_until,
					created_at,
					created_by,
					updated_at,
					updated_by,
				};
				if (instructor_id) classInstance.instructor_id = instructor_id;
				if (trainer_id) classInstance.trainer_id = trainer_id;
				classInstances.push(classInstance);
			}
			if (event === "update") {
				const classInstance = {
					event_plan_id,
					name,
					class_date: startTime,
					start_time: startTime,
					end_time: endTime,
					class_type,
					notes,
					is_recurring: false, // child classes are not recurring themselves
					valid_from,
					valid_until,
					created_at,
					created_by,
					updated_at,
					updated_by,
				};
				if (instructor_id) classInstance.instructor_id = instructor_id;
				if (trainer_id) classInstance.trainer_id = trainer_id;
				classInstances.push(classInstance);
			}
		}

		// Move to next day
		currentDate.setDate(currentDate.getDate() + 1);
	}

	return classInstances;
};

export const classRepository = {
	findBySearchPaginated: async (search, { page = 1, limit = 10, scheduleType = 'all', startDate, endDate, today }) => {
		const skip = (page - 1) * limit;
		
		// Build where clause with search + scheduleType filter
		const where = {
			deleted_at: null,
			OR: [
				{ name: { contains: search, mode: 'insensitive' } },
				{ notes: { contains: search, mode: 'insensitive' } },
				{ class_type: { contains: search, mode: 'insensitive' } },
				{ instructor: { name: { contains: search, mode: 'insensitive' } } },
				{ trainer: { name: { contains: search, mode: 'insensitive' } } }
			]
		};
		
		// Add scheduleType filter
		if (scheduleType === 'recurring_patterns') {
			where.is_recurring = true;
		} else if (scheduleType === 'instances') {
			where.parent_class_id = { not: null };
		} else if (scheduleType === 'single') {
			where.is_recurring = false;
			where.parent_class_id = null;
		}
		
		// Add date filter
		if (today) {
			const todayStart = new Date();
			todayStart.setHours(0, 0, 0, 0);
			const todayEnd = new Date();
			todayEnd.setHours(23, 59, 59, 999);

			const startWithOffset = new Date(todayStart.getTime() + 7 * 60 * 60 * 1000); // Tambah 7 jam
			const endWithOffset = new Date(todayEnd.getTime() + 7 * 60 * 60 * 1000); // Tambah 7 jam
			where.start_time = {
				gte: startWithOffset,
				lte: endWithOffset
			};
		} else if (startDate && endDate) {
			const start = new Date(startDate);
			start.setHours(0, 0, 0, 0);
			const end = new Date(endDate);
			end.setHours(23, 59, 59, 999);
			const startWithOffset = new Date(start.getTime() + 7 * 60 * 60 * 1000); // Tambah 7 jam
			const endWithOffset = new Date(end.getTime() + 7 * 60 * 60 * 1000); // Tambah 7 jam
			where.start_time = {
				gte: startWithOffset,
				lte: endWithOffset
			};
		}
		
		const classes = await prisma.class.findMany({
			where,
			skip,
			take: limit,
			include: {
				event_plan: true,
				instructor: true,
				trainer: true,
				attendances: true
			},
			orderBy: { created_at: 'desc' }
		});
		const total = await prisma.class.count({ where });
		return {
			classes,
			total,
			page,
			limit,
			hasNext: skip + classes.length < total,
			hasPrev: page > 1
		};
	},
	findAll: async () => {
		return await prisma.class.findMany({
			where: {
				deleted_at: null
			},
			include: {
				event_plan: true,
				instructor: true,
				trainer: true,
				attendances: true
			},
			orderBy: { created_at: 'desc' }
		});
	},

	findBySearch: async (search) => {
		return await prisma.class.findMany({
			where: {
				deleted_at: null,
				OR: [
					{ notes: { contains: search, mode: 'insensitive' } },
					{ class_type: { contains: search, mode: 'insensitive' } }
				]
			},
			include: {
				event_plan: true,
				instructor: true,
				trainer: true,
				attendances: true
			},
			orderBy: { created_at: 'desc' }
		});
	},

	findById: async (id) => {
		const classData = await prisma.class.findUnique({
			where: { id: Number(id), deleted_at: null },
			include: {
				event_plan: true,
				instructor: true,
				trainer: true,
				attendances: true
			}
		});
		
		// If this is a recurring parent, count generated children
		if (classData && classData.is_recurring) {
			const childCount = await prisma.class.count({
				where: { parent_class_id: Number(id) },
			});
			return {
				...classData,
				generated_instances: childCount,
			};
		}
		
		return classData;
	},

	create: async (data) => {
		const event = "create";
		// If recurring, create parent + generate child classes
		if (data.is_recurring) {
			// Create parent class (template)
			const parentClass = await prisma.class.create({
				data: {
					...data,
					class_date: new Date(data.valid_from), // use valid_from as class_date
					start_time: new Date(data.valid_from), // will be overridden by recurrence pattern
					end_time: new Date(data.valid_from),
				},
			});

			// Generate child classes
			const childClasses = await generateRecurringClasses({
				...data,
				parent_class_id: parentClass.id,
				event: event,
			});

			// Bulk insert child classes
			if (childClasses.length > 0) {
				await prisma.class.createMany({
					data: childClasses.map(cls => ({
						...cls,
						parent_class_id: parentClass.id,
					})),
				});
			}

			return parentClass;
		} else {
			// Regular single class
			return await prisma.class.create({ data });
		}
	},

	update: async (id, data) => {
		const event = "update";
		const existingClass = await prisma.class.findUnique({
			where: { id: Number(id) },
		});

		if (!existingClass) {
			throw new Error('Class not found');
		}

		// If updating a recurring parent class
		if (existingClass.is_recurring && data.is_recurring) {
			// Get all existing child classes with their attendance count
			const existingChildren = await prisma.class.findMany({
				where: { parent_class_id: Number(id) },
				include: {
					_count: {
						select: { attendances: true }
					}
				}
			});

			// Delete only child classes that have NO attendances
			const childrenToDelete = existingChildren
				.filter(child => child._count.attendances === 0)
				.map(child => child.id);
			
			if (childrenToDelete.length > 0) {
				await prisma.class.deleteMany({
					where: { id: { in: childrenToDelete } },
				}); // console.log(`Deleted ${childrenToDelete.length} child classes without attendances`);
			}

			// Update parent
			const updatedParent = await prisma.class.update({
				where: { id: Number(id) },
				data: {
					...data,
					class_date: new Date(data.valid_from),
					start_time: new Date(data.valid_from),
					end_time: new Date(data.valid_from),
				},
			});

			// Generate new child classes pattern
			const newChildClasses = await generateRecurringClasses({
				...data,
				parent_class_id: updatedParent.id,
				event: event,
			});

			// Get remaining children (those with attendances)
			const remainingChildren = await prisma.class.findMany({
				where: { parent_class_id: Number(id) }
			});

			// Update existing children that match the new pattern
			for (const newClass of newChildClasses) {
				const matchingChild = remainingChildren.find(child => {
					const childDate = new Date(child.class_date).toISOString().split('T')[0];
					const newDate = new Date(newClass.class_date).toISOString().split('T')[0];
					return childDate === newDate;
				});

				if (matchingChild) {
					// Update existing child class
					const updateData = {
						event_plan_id: newClass.event_plan_id,
						name: newClass.name,
						start_time: newClass.start_time,
						end_time: newClass.end_time,
						class_type: newClass.class_type,
						notes: newClass.notes,
						updated_at: newClass.updated_at,
						updated_by: newClass.updated_by,
					};
					if (newClass.instructor_id) {
						updateData.instructor_id = newClass.instructor_id;
						updateData.trainer_id = null; // Clear trainer if instructor is set
					} else if (newClass.trainer_id) {
						updateData.trainer_id = newClass.trainer_id;
						updateData.instructor_id = null; // Clear instructor if trainer is set
					}
					await prisma.class.update({
						where: { id: matchingChild.id },
						data: updateData
					}); // console.log(`Updated existing child class ID ${matchingChild.id}`);
				} else {
					// Create new child class (doesn't exist yet)
					await prisma.class.create({
						data: {
							...newClass,
							parent_class_id: updatedParent.id,
						}
					}); // console.log(`Created new child class for date ${newClass.class_date}`);
				}
			}

			return updatedParent;
		} else {
			// Regular update
			return await prisma.class.update({
				where: { id: Number(id) },
				data,
			});
		}
	},

	delete: async (id) => {
		const existingClass = await prisma.class.findUnique({
			where: { id: Number(id) },
		});

		if (!existingClass) {
			throw new Error('Class not found');
		}

		// If deleting a recurring parent, also delete children
		if (existingClass.is_recurring) {
			await prisma.class.deleteMany({
				where: { parent_class_id: Number(id) },
			});
		}

		return await prisma.class.delete({
			where: { id: Number(id) },
		});
	},

	findAllPaginated: async ({ page = 1, limit = 10, scheduleType = 'all', startDate, endDate, today, orderBy }) => {
		const skip = (page - 1) * limit;
		
		// Build where clause based on scheduleType filter
		let where = { deleted_at: null };
		if (scheduleType === 'recurring_patterns') {
			where.is_recurring = true;
		} else if (scheduleType === 'instances') {
			where.parent_class_id = { not: null };
		} else if (scheduleType === 'single') {
			where.is_recurring = false;
			where.parent_class_id = null;
		}
		// 'all' = no filter, empty where
		
		// Add date filter
		if (today) {
			const todayStart = new Date();
			todayStart.setHours(0, 0, 0, 0);
			const todayEnd = new Date();
			todayEnd.setHours(23, 59, 59, 999);
			where.class_date = {
				gte: todayStart,
				lte: todayEnd
			};
		} else if (startDate && endDate) {
			const start = new Date(startDate);
			start.setHours(0, 0, 0, 0);
			const end = new Date(endDate);
			end.setHours(23, 59, 59, 999);
			where.class_date = {
				gte: start,
				lte: end
			};
		}
		
		const classes = await prisma.class.findMany({
			where,
			skip,
			take: limit,
			include: {
				event_plan: true,
				instructor: true,
				trainer: true,
				attendances: true
			},
			orderBy
		});
		const total = await prisma.class.count({ where });
		return {
			classes,
			total,
			page,
			limit,
			hasNext: skip + classes.length < total,
			hasPrev: page > 1
		};
	},

	/**
	 * Find classes by date range (for schedule view)
	 */
	findByDateRange: async (startDate, endDate, filters = {}) => {
		// Parse as UTC to avoid timezone conversion
		const start = new Date(startDate + 'T00:00:00.000Z');
		const end = new Date(endDate + 'T23:59:59.999Z');
		const where = {
			start_time: {
				gte: start,
				lte: end,
			},
			// Exclude recurring parent classes (only show actual class instances)
			is_recurring: false,
			deleted_at: null,
		};
		
		if (filters.instructor_id && filters.trainer_id) {
			// If both instructor_id and trainer_id provided, use OR
			where.OR = [
				{ instructor_id: Number(filters.instructor_id) },
				{ trainer_id: Number(filters.trainer_id) }
			];
		} else if (filters.instructor_id) {
			where.instructor_id = Number(filters.instructor_id);
		} else if (filters.trainer_id) {
			where.trainer_id = Number(filters.trainer_id);
		}
		
		if (filters.class_type) {
			where.class_type = filters.class_type;
		}
		
		if (filters.event_plan_id) {
			where.event_plan_id = Number(filters.event_plan_id);
		}
		
		const classes = await prisma.class.findMany({
			where,
			include: {
				event_plan: true,
				instructor: {
					select: {
						id: true,
						name: true,
						email: true,
						photo: true,
						role: true,
					},
				},
				trainer: {
					select: {
						id: true,
						name: true,
						email: true,
						photo: true,
						role: true,
					},
				},
				attendances: {
					where: {
						status: {
							in: ['booked', 'checked_in'],
						},
					},
					include: {
						member: {
							select: {
								id: true,
								name: true,
								email: true,
								photo: true,
							},
						},
					},
				},
			},
			orderBy: [
				{ class_date: 'asc' },
				{ start_time: 'asc' },
			],
		});
		
		// Add calculated fields
		return classes.map(cls => ({
			...cls,
			total_attendances: cls.attendances.length,
			available_slots: cls.event_plan.max_visitor - cls.attendances.length,
			is_full: cls.attendances.length >= cls.event_plan.max_visitor,
		}));
	},

	/**
	 * Find class by ID with detailed info
	 */
	findByIdWithDetails: async (id) => {
		const cls = await prisma.class.findUnique({
			where: { id: Number(id), deleted_at: null },
			include: {
				event_plan: true,
				instructor: {
					select: {
						id: true,
						name: true,
						email: true,
						photo: true,
						role: true,
					},
				},
				trainer: {
					select: {
						id: true,
						name: true,
						email: true,
						photo: true,
						role: true,
					},
				},
				attendances: {
					include: {
						member: {
							select: {
								id: true,
								name: true,
								email: true,
								photo: true,
								phone: true,
							},
						},
					},
					orderBy: {
						created_at: 'asc',
					},
				},
			},
		});
		
		if (!cls) return null;
		
		// Add calculated fields
		return {
			...cls,
			total_attendances: cls.attendances.length,
			available_slots: cls.event_plan.max_visitor - cls.attendances.length,
			is_full: cls.attendances.length >= cls.event_plan.max_visitor,
			attendances_by_status: {
				booked: cls.attendances.filter(a => a.status === 'booked').length,
				checked_in: cls.attendances.filter(a => a.status === 'checked_in').length,
				cancelled: cls.attendances.filter(a => a.status === 'cancelled').length,
			},
		};
	},

	findBySearchPaginatedExcludeRecurringParent: async (search, { page = 1, limit = 10, scheduleType = 'all', startDate, endDate, today }) => {
		const skip = (page - 1) * limit;
		
		// Build where clause with search + scheduleType filter
		const where = {
			deleted_at: null,
			OR: [
				{ name: { contains: search, mode: 'insensitive' } },
				{ notes: { contains: search, mode: 'insensitive' } },
				{ class_type: { contains: search, mode: 'insensitive' } },
				{ instructor: { name: { contains: search, mode: 'insensitive' } } },
				{ trainer: { name: { contains: search, mode: 'insensitive' } } }
			]
		};
		
		// Add scheduleType filter
		if (scheduleType === 'recurring_patterns') {
			where.is_recurring = true;
		} else if (scheduleType === 'instances') {
			where.parent_class_id = { not: null };
		} else if (scheduleType === 'single') {
			where.is_recurring = false;
			where.parent_class_id = null;
		}
		
		// Add date filter
		if (today) {
			const todayStart = new Date();
			todayStart.setHours(0, 0, 0, 0);
			const todayEnd = new Date();
			todayEnd.setHours(23, 59, 59, 999);

			const startWithOffset = new Date(todayStart.getTime() + 7 * 60 * 60 * 1000); // Tambah 7 jam
			const endWithOffset = new Date(todayEnd.getTime() + 7 * 60 * 60 * 1000); // Tambah 7 jam
			where.start_time = {
				gte: startWithOffset,
				lte: endWithOffset
			};
		} else if (startDate && endDate) {
			const start = new Date(startDate);
			start.setHours(0, 0, 0, 0);
			const end = new Date(endDate);
			end.setHours(23, 59, 59, 999);
			const startWithOffset = new Date(start.getTime() + 7 * 60 * 60 * 1000); // Tambah 7 jam
			const endWithOffset = new Date(end.getTime() + 7 * 60 * 60 * 1000); // Tambah 7 jam
			where.start_time = {
				gte: startWithOffset,
				lte: endWithOffset
			};
		}
		
		const classes = await prisma.class.findMany({
			where: {
				deleted_at: null,
				NOT: {
				is_recurring: true,
				parent_class_id: null
				}
			},
			skip,
			take: limit,
			include: {
				event_plan: true,
				instructor: true,
				trainer: true,
				attendances: true
			},
			orderBy: { created_at: 'desc' }
		});
		const total = await prisma.class.count({ where });
		return {
			classes,
			total,
			page,
			limit,
			hasNext: skip + classes.length < total,
			hasPrev: page > 1
		};
	},

	findAllPaginatedExcludeRecurringParent: async ({ page = 1, limit = 10, scheduleType = 'all', startDate, endDate, today }) => {
		const skip = (page - 1) * limit;
		
		// Build where clause based on scheduleType filter
		let where = { deleted_at: null };
		if (scheduleType === 'recurring_patterns') {
			where.is_recurring = true;
		} else if (scheduleType === 'instances') {
			where.parent_class_id = { not: null };
		} else if (scheduleType === 'single') {
			where.is_recurring = false;
			where.parent_class_id = null;
		}
		// 'all' = no filter, empty where
		
		// Add date filter
		if (today) {
			const todayStart = new Date();
			todayStart.setHours(0, 0, 0, 0);
			const todayEnd = new Date();
			todayEnd.setHours(23, 59, 59, 999);
			where.class_date = {
				gte: todayStart,
				lte: todayEnd
			};
		} else if (startDate && endDate) {
			const start = new Date(startDate);
			start.setHours(0, 0, 0, 0);
			const end = new Date(endDate);
			end.setHours(23, 59, 59, 999);
			where.class_date = {
				gte: start,
				lte: end
			};
		}
		
		const classes = await prisma.class.findMany({
			where: {
				deleted_at: null,
				NOT: {
				is_recurring: true,
				parent_class_id: null
				}
			},
			skip,
			take: limit,
			include: {
				event_plan: true,
				instructor: true,
				trainer: true,
				attendances: true
			},
			orderBy: { created_at: 'desc' }
		});
		const total = await prisma.class.count({ where });
		return {
			classes,
			total,
			page,
			limit,
			hasNext: skip + classes.length < total,
			hasPrev: page > 1
		};
	},

	softDelete: async (id, deletedBy) => {
		return await prisma.class.update({
		where: { id: Number(id) },
		data: {
			deleted_at: new Date(),
			deleted_by: deletedBy.toString()
		}
		});
	},

	findByIdWithAttendances: async (id, includeDeleted = false) => {
		const where = { id: Number(id) };
		return await prisma.class.findUnique({
			where,
			include: { 
				event_plan: true, 
				attendances: {
					where: includeDeleted ? {} : { deleted_at: null },
					include: { member: true }
				}
			}
		});
	},

	findByIdWithEventPlan: async (id) => {
		return await prisma.class.findUnique({
			where: { id: Number(id) },
			include: { event_plan: true, attendances: true }
		});
	},

	findByIdWithEventPlanOnly: async (id, includeDeletedAttendances = false) => {
		return await prisma.class.findUnique({
			where: { id: Number(id) },
			include: { 
				event_plan: true,
				attendances: {
					where: includeDeletedAttendances ? {} : { deleted_at: null }
				}
			}
		});
	},
};
