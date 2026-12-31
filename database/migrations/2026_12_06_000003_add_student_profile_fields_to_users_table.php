<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('users')) {
            return;
        }

        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'date_of_birth')) {
                $table->date('date_of_birth')->nullable()->after('email');
            }
            if (! Schema::hasColumn('users', 'father_name')) {
                $table->string('father_name')->nullable()->after('date_of_birth');
            }
            if (! Schema::hasColumn('users', 'mother_name')) {
                $table->string('mother_name')->nullable()->after('father_name');
            }
            if (! Schema::hasColumn('users', 'father_phone')) {
                $table->string('father_phone', 30)->nullable()->after('mother_name');
            }
            if (! Schema::hasColumn('users', 'mother_phone')) {
                $table->string('mother_phone', 30)->nullable()->after('father_phone');
            }
            if (! Schema::hasColumn('users', 'secondary_phone')) {
                $table->string('secondary_phone', 30)->nullable()->after('mother_phone');
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('users')) {
            return;
        }

        Schema::table('users', function (Blueprint $table) {
            $columns = array_filter([
                'date_of_birth',
                'father_name',
                'mother_name',
                'father_phone',
                'mother_phone',
                'secondary_phone',
            ], fn ($col) => Schema::hasColumn('users', $col));

            if (! empty($columns)) {
                $table->dropColumn($columns);
            }
        });
    }
};
