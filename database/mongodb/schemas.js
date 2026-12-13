
const database = db.getSiblingDB("smartcommerce");

function createCollection(name, required, properties) {
    const validator = {
        $jsonSchema: {
            bsonType: "object",
            required: required,
            properties: properties
        }
    };

    if (database.getCollectionNames().includes(name)) {
        const result = database.runCommand({
            collMod: name,
            validator: validator,
            validationLevel: "strict",
            validationAction: "error"
        });

        if (!result.ok) {
            throw new Error("Validation error: " + name);
        }
    } else {
        database.createCollection(name, {
            validator: validator,
            validationLevel: "strict",
            validationAction: "error"
        });
    }

    print("[OK] Collection: " + name);
}

// Common numeric type
const number = {
    bsonType: ["int", "long", "double", "decimal"],
    minimum: 0
};

// 1. Customers
createCollection(
    "customers",
    ["customer_id", "name", "email"],
    {
        customer_id: { bsonType: "string" },
        name: { bsonType: "string" },
        email: { bsonType: "string" },
        city: { bsonType: "string" },
        preferences: {
            bsonType: "array",
            items: { bsonType: "string" }
        },
        created_at: { bsonType: "date" }
    }
);

// 2. Products
createCollection(
    "products",
    ["product_id", "name", "price", "stock",
     "category_id", "brand_id", "attributes"],
    {
        product_id: { bsonType: "string" },
        name: { bsonType: "string" },
        price: number,
        stock: {
            bsonType: ["int", "long"],
            minimum: 0
        },
        category_id: { bsonType: "string" },
        brand_id: { bsonType: "string" },
        attributes: { bsonType: "object" }
    }
);

// 3. Orders
createCollection(
    "orders",
    ["order_id", "customer_id", "items",
     "total", "status", "created_at"],
    {
        order_id: { bsonType: "string" },
        customer_id: { bsonType: "string" },
        items: {
            bsonType: "array",
            minItems: 1,
            items: {
                bsonType: "object",
                required: [
                    "product_id",
                    "quantity",
                    "price"
                ],
                properties: {
                    product_id: { bsonType: "string" },
                    quantity: {
                        bsonType: ["int", "long"],
                        minimum: 1
                    },
                    price: number
                }
            }
        },
        total: number,
        status: {
            enum: ["pending", "completed", "cancelled"]
        },
        created_at: { bsonType: "date" }
    }
);

// 4. Reviews
createCollection(
    "reviews",
    ["review_id", "customer_id", "product_id", "rating"],
    {
        review_id: { bsonType: "string" },
        customer_id: { bsonType: "string" },
        product_id: { bsonType: "string" },
        rating: {
            bsonType: "int",
            minimum: 1,
            maximum: 5
        },
        comment: { bsonType: "string" },
        created_at: { bsonType: "date" }
    }
);

// 5. Categories
createCollection(
    "categories",
    ["category_id", "name"],
    {
        category_id: { bsonType: "string" },
        name: { bsonType: "string" },
        description: { bsonType: "string" }
    }
);

// 6. Brands
createCollection(
    "brands",
    ["brand_id", "name"],
    {
        brand_id: { bsonType: "string" },
        name: { bsonType: "string" },
        country: { bsonType: "string" }
    }
);

print("[SUCCESS] All collections are configured.");

