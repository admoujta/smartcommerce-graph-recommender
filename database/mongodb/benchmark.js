
// ==========================================
// SMARTCOMMERCE - MONGODB BENCHMARK
// ==========================================

const database = db.getSiblingDB("smartcommerce");


// ==========================================
// 1. BENCHMARK CONFIGURATION
// ==========================================

const benchmarks = [
    {
        name: "Products by category and price",

        collection: "products",

        filter: {
            category_id: "CAT001",
            price: {
                $gte: 1000,
                $lte: 5000
            }
        },

        sort: { price: 1 },

        index: {
            category_id: 1,
            price: 1
        },

        indexName: "idx_products_category_price"
    },

    {
        name: "Customer order history",

        collection: "orders",

        filter: {
            customer_id: "C0001"
        },

        sort: {
            created_at: -1
        },

        index: {
            customer_id: 1,
            created_at: -1
        },

        indexName: "idx_orders_customer_date"
    },

    {
        name: "Out-of-stock products",

        collection: "products",

        filter: {
            stock: 0
        },

        sort: {},

        index: {
            stock: 1
        },

        indexName: "idx_products_stock"
    }
];


// ==========================================
// 2. EXTRACT EXECUTION STAGES
// ==========================================

function extractStages(plan) {

    const stages = new Set();

    function visit(value) {

        if (!value || typeof value !== "object") {
            return;
        }

        if (value.stage) {
            stages.add(value.stage);
        }

        Object.values(value).forEach(visit);
    }

    visit(plan);

    return Array.from(stages);
}


// ==========================================
// 3. EXECUTE BENCHMARK
// ==========================================

function runBenchmark(config, hint = null) {

    const collection = database.getCollection(
        config.collection
    );

    let cursor = collection.find(config.filter);

    if (Object.keys(config.sort).length > 0) {

        cursor = cursor.sort(config.sort);
    }

    if (hint !== null) {

        cursor = cursor.hint(hint);
    }

    const result = cursor.explain(
        "executionStats"
    );

    const stats = result.executionStats;

    const winningPlan =
        result.queryPlanner.winningPlan;

    return {
        query: config.name,

        stages: extractStages(winningPlan),

        returned: Number(stats.nReturned),

        documentsExamined: Number(
            stats.totalDocsExamined
        ),

        keysExamined: Number(
            stats.totalKeysExamined
        ),

        executionTimeMs: Number(
            stats.executionTimeMillis
        )
    };
}


// ==========================================
// 4. COMPARE PERFORMANCE
// ==========================================

function compareResults(before, after) {

    if (before.returned !== after.returned) {

        throw new Error(
            "Benchmark returned different result counts"
        );
    }

    const reduction =
        before.documentsExamined > 0
        ? (
            1 -
            after.documentsExamined /
            before.documentsExamined
        ) * 100
        : 0;

    printjson({
        query: before.query,

        before: before,

        after: after,

        improvement: {
            sameResultCount: true,

            documentsSaved:
                before.documentsExamined -
                after.documentsExamined,

            documentsReductionPercent:
                Number(reduction.toFixed(2))
        }
    });
}


// ==========================================
// 5. BENCHMARK BEFORE INDEXATION
// ==========================================

print("\nSmartCommerce - MongoDB Benchmark");
print("=".repeat(65));

const beforeResults = [];

print("\n[PHASE 1] Baseline without index usage");

for (const config of benchmarks) {

    const collection = database.getCollection(
        config.collection
    );

    const indexExists = collection.getIndexes()
        .some(index => index.name === config.indexName);

    if (indexExists) {

        print(
            "[INFO] Index already exists: " +
            config.indexName
        );
    }

    // Force a full collection scan.
    // This keeps the baseline reproducible.

    const result = runBenchmark(
        config,
        { $natural: 1 }
    );

    beforeResults.push(result);

    printjson(result);
}


// ==========================================
// 6. CREATE PERFORMANCE INDEXES
// ==========================================

print("\n[PHASE 2] Creating performance indexes");

for (const config of benchmarks) {

    const indexName = database
        .getCollection(config.collection)
        .createIndex(
            config.index,
            { name: config.indexName }
        );

    print("[OK] Index created or already exists: " + indexName);
}


// ==========================================
// 7. BENCHMARK AFTER INDEXATION
// ==========================================

print("\n[PHASE 3] Benchmark with indexes");

const afterResults = [];

for (const config of benchmarks) {

    // Let the MongoDB query optimizer choose.

    const result = runBenchmark(config);

    afterResults.push(result);

    printjson(result);
}


// ==========================================
// 8. FINAL COMPARISON
// ==========================================

print("\n[PHASE 4] Performance comparison");

for (let i = 0; i < benchmarks.length; i++) {

    compareResults(
        beforeResults[i],
        afterResults[i]
    );
}


// ==========================================
// 9. VERIFY EXPLICIT INDEX USAGE
// ==========================================

print("\n[PHASE 5] Forced index verification");

for (const config of benchmarks) {

    const result = runBenchmark(
        config,
        config.indexName
    );

    printjson(result);
}


// ==========================================
// 10. DISPLAY AVAILABLE INDEXES
// ==========================================

print("\n[PHASE 6] Product indexes");

printjson(
    database.products.getIndexes()
);

print("\n[PHASE 7] Order indexes");

printjson(
    database.orders.getIndexes()
);

print("\n" + "=".repeat(65));

print("[SUCCESS] MongoDB benchmark completed.");

