const database = db.getSiblingDB("smartcommerce");

// Q1 - Find products by category

print("\nQ1 - Computer products");

printjson(
    database.products.find(
        { category_id: "CAT001" },
        {
            _id: 0,
            product_id: 1,
            name: 1,
            price: 1,
            stock: 1
        }
    ).limit(10).toArray()
);
// Q2 - Find products by price range

print("\nQ2 - Products between 1000 and 5000 MAD");

printjson(
    database.products.find(
        {
            price: {
                $gte: 1000,
                $lte: 5000
            }
        },
        {
            _id: 0,
            product_id: 1,
            name: 1,
            price: 1
        }
    ).sort({ price: 1 }).limit(10).toArray()
);
// Q3 - Customer order history

print("\nQ3 - Order history of customer C0001");

printjson(
    database.orders.find(
        { customer_id: "C0001" },
        {
            _id: 0,
            order_id: 1,
            items: 1,
            total: 1,
            status: 1,
            created_at: 1
        }
    ).sort({ created_at: -1 }).toArray()
);
// Q4 - Out-of-stock products

print("\nQ4 - Out-of-stock products");

printjson(
    database.products.find(
        { stock: 0 },
        {
            _id: 0,
            product_id: 1,
            name: 1,
            stock: 1
        }
    ).toArray()
);
// Q5 - Monthly revenue

print("\nQ5 - Monthly revenue");

printjson(
    database.orders.aggregate([
        {
            $match: {
                status: "completed"
            }
        },
        {
            $group: {
                _id: {
                    $dateToString: {
                        format: "%Y-%m",
                        date: "$created_at"
                    }
                },
                revenue: { $sum: "$total" },
                orders_count: { $sum: 1 }
            }
        },
        {
            $sort: { _id: 1 }
        },
        {
            $project: {
                _id: 0,
                month: "$_id",
                revenue: 1,
                orders_count: 1
            }
        }
    ]).toArray()
);
// Q6 - Top 10 best-selling products

print("\nQ6 - Best-selling products");

printjson(
    database.orders.aggregate([
        {
            $match: {
                status: "completed"
            }
        },
        {
            $unwind: "$items"
        },
        {
            $group: {
                _id: "$items.product_id",
                quantity_sold: {
                    $sum: "$items.quantity"
                },
                revenue: {
                    $sum: {
                        $multiply: [
                            "$items.quantity",
                            "$items.price"
                        ]
                    }
                }
            }
        },
        {
            $sort: {
                quantity_sold: -1,
                _id: 1
            }
        },
        {
            $limit: 10
        },
        {
            $lookup: {
                from: "products",
                localField: "_id",
                foreignField: "product_id",
                as: "product"
            }
        },
        {
            $unwind: "$product"
        },
        {
            $project: {
                _id: 0,
                product_id: "$_id",
                name: "$product.name",
                quantity_sold: 1,
                revenue: 1
            }
        }
    ]).toArray()
);
// Q7 - Highest-rated products

print("\nQ7 - Highest-rated products");

printjson(
    database.reviews.aggregate([
        {
            $group: {
                _id: "$product_id",
                average_rating: {
                    $avg: "$rating"
                },
                reviews_count: {
                    $sum: 1
                }
            }
        },
        {
            $match: {
                reviews_count: { $gte: 5 }
            }
        },
        {
            $sort: {
                average_rating: -1,
                reviews_count: -1,
                _id: 1
            }
        },
        {
            $limit: 10
        },
        {
            $lookup: {
                from: "products",
                localField: "_id",
                foreignField: "product_id",
                as: "product"
            }
        },
        {
            $unwind: "$product"
        },
        {
            $project: {
                _id: 0,
                product_id: "$_id",
                name: "$product.name",
                average_rating: {
                    $round: ["$average_rating", 2]
                },
                reviews_count: 1
            }
        }
    ]).toArray()
);
// Q8 - Business dashboard statistics

print("\nQ8 - Business dashboard statistics");

printjson(
    database.orders.aggregate([
        {
            $facet: {
                orders_by_status: [
                    {
                        $group: {
                            _id: "$status",
                            count: { $sum: 1 }
                        }
                    }
                ],

                sales_summary: [
                    {
                        $match: {
                            status: "completed"
                        }
                    },
                    {
                        $group: {
                            _id: null,
                            total_revenue: {
                                $sum: "$total"
                            },
                            completed_orders: {
                                $sum: 1
                            },
                            average_order_value: {
                                $avg: "$total"
                            }
                        }
                    },
                    {
                        $project: {
                            _id: 0,
                            total_revenue: 1,
                            completed_orders: 1,
                            average_order_value: {
                                $round: [
                                    "$average_order_value",
                                    2
                                ]
                            }
                        }
                    }
                ],

                top_customers: [
                    {
                        $match: {
                            status: "completed"
                        }
                    },
                    {
                        $group: {
                            _id: "$customer_id",
                            total_spent: {
                                $sum: "$total"
                            }
                        }
                    },
                    {
                        $sort: {
                            total_spent: -1,
                            _id: 1
                        }
                    },
                    {
                        $limit: 5
                    }
                ]
            }
        }
    ]).toArray()
);

print("\n[SUCCESS] All 8 MongoDB queries completed.");
